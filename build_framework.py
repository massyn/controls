"""Build framework.json from the sources listed in oscal.yaml.

Each source has `title`, `oscal` (URL of a JSON or YAML file) and `ref`. The entry for
`ref` in framework.json is replaced; every other entry is left alone. The keys
`publish` and `licence` are read by build_site.py.

Optional keys, for sources of different shapes:

  classes: [subcategory]   OSCAL catalogues: which control classes are
                           requirements. Default: controls with no children.
  label_prefix: "..."      OSCAL catalogues: text to drop from the front of
                           each label to leave the publisher's id.
  domain_depth: 0          OSCAL catalogues: which heading above a requirement
                           is its domain, counting from the top (0).
  statement_class: "..."   OSCAL catalogues: keep only statements of this class.
  domains:                 Domain names keyed by the first part of the id, for
    "1": "..."             files that have no headings worth using. The
                           requirements are sorted by id.
  title_as_text: true      The title is the requirement itself where there is
                           no statement.
  unwrap: true             Join lines that the file has hard-wrapped.
  items: controls          Not an OSCAL catalogue: dotted path to a list.
  nested: controls         Key under which an item holds further items.
  id_parts: 3              Only ids with at least this many dotted parts are
                           requirements; shorter ones are headings.
  fields:                  Keys to read from each item of `items`. `id` is
    id: scf_id             required; leave out any other to skip it.
    domain: scf_domain
    title: scf_control_name
  meta:                    Values that override what the source file says.
    publisher: "..."
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sys
import urllib.request
from collections import Counter
from collections.abc import Iterator
from pathlib import Path

import yaml

logger = logging.getLogger("build_framework")

HERE = Path(__file__).parent
INSERT = re.compile(r"\{\{\s*insert:\s*param,\s*([^\s}]+)\s*\}\}")
# A line break that is not before a list item or an "OR" between them.
WRAP = re.compile(r"(?<!:)\n(?!\s*(?:[-•]|OR\b|AND\b|\d+\.|[a-z]\.\s))[ \t]*")


def fetch(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=120) as response:
        if url.endswith((".yml", ".yaml")):
            return yaml.safe_load(response)
        return json.load(response)


def walk_controls(
    node: dict, headings: tuple[str, ...] = ()
) -> Iterator[tuple[dict, tuple[str, ...]]]:
    """Yield every control with the titles of the groups and controls above it."""
    for group in node.get("groups", []):
        yield from walk_controls(group, (*headings, group.get("title", "")))
    for control in node.get("controls", []):
        yield control, headings
        yield from walk_controls(control, (*headings, control.get("title", "")))


def is_withdrawn(control: dict) -> bool:
    return any(
        prop["name"] == "status" and prop["value"].lower() == "withdrawn"
        for prop in control.get("props", [])
    )


def label_of(item: dict) -> str:
    """Return the publisher's printed label: the label property without a class."""
    for prop in item.get("props", []):
        if prop["name"] == "label" and "class" not in prop:
            return prop["value"]
    return ""


def fill_params(text: str, params: dict) -> str:
    """Replace OSCAL parameter insertions with NIST's bracketed wording."""

    def wording(match: re.Match) -> str:
        param = params[match.group(1)]
        if "select" not in param:
            return f"[Assignment: {param.get('label', param['id'])}]"
        how_many = param["select"].get("how-many")
        heading = (
            "Selection (one or more)" if how_many == "one-or-more" else "Selection"
        )
        choices = "; ".join(param["select"].get("choice", []))
        return f"[{heading}: {fill_params(choices, params)}]"

    return INSERT.sub(wording, text)


def prose(part: dict, numbered: bool = False) -> list[str]:
    """Return the text of a part and its sub-parts, in order, with item labels.

    Only sub-parts are numbered: a label on the statement itself is a heading.
    """
    lines = []
    if part.get("prose"):
        label = label_of(part) if numbered else ""
        lines.append(f"{label} {part['prose']}".strip())
    for child in part.get("parts", []):
        lines += prose(child, numbered=True)
    return lines


def oscal_requirements(
    catalog: dict,
    classes: list[str] | None,
    label_prefix: str,
    domain_depth: int,
    statement_class: str | None,
) -> list[dict]:
    controls = list(walk_controls(catalog))
    params = {
        param["id"]: param
        for node in [catalog, *(control for control, _ in controls)]
        for param in node.get("params", [])
    }
    requirements = []
    for control, headings in controls:
        wanted = (
            control.get("class") in classes if classes else not control.get("controls")
        )
        if not wanted or is_withdrawn(control):
            continue
        title = control.get("title", "")
        text = [
            line
            for part in control.get("parts", [])
            if part["name"] == "statement"
            and (statement_class is None or part.get("class") == statement_class)
            for line in prose(part)
        ]
        # A label with spaces is a display heading, not an identifier.
        label = label_of(control).removeprefix(label_prefix)
        identifier = label if label and " " not in label else control["id"]
        requirements.append(
            {
                "id": identifier,
                "domain": "".join(headings[domain_depth : domain_depth + 1]),
                # Some catalogues repeat the id as the title, which means "no title".
                "title": "" if title in (control["id"], identifier) else title,
                "text": fill_params("\n".join(text), params),
            }
        )
    return requirements


def reshape(requirements: list[dict], source: dict) -> list[dict]:
    """Apply the options for sources that lack headings or statements."""
    for requirement in requirements:
        if source.get("unwrap"):
            requirement["text"] = WRAP.sub(" ", requirement["text"])
        if source.get("title_as_text") and not requirement["text"]:
            requirement["text"], requirement["title"] = requirement["title"], ""
        if "domains" in source:
            requirement["domain"] = source["domains"][requirement["id"].split(".")[0]]
    if "domains" in source:
        requirements.sort(key=lambda requirement: natural(requirement["id"]))
    return requirements


def natural(identifier: str) -> list[tuple[str, int]]:
    """Sort key that puts 1.2 before 1.10, and A1 after 12."""
    return [
        (letters, int(digits))
        for letters, digits in re.findall(r"([A-Z]*)(\d+)", identifier)
    ]


def walk_items(items: list[dict], nested: str | None) -> Iterator[dict]:
    for item in items:
        yield item
        if nested:
            yield from walk_items(item.get(nested, []), nested)


def flat_requirements(document: dict, source: dict) -> list[dict]:
    items = document
    for key in source["items"].split("."):
        items = items[key]
    fields = source["fields"]

    def read(item: dict, name: str) -> str:
        # Only the id is required of every item.
        return str(item.get(fields[name]) or "").strip() if name in fields else ""

    return [
        {
            "id": str(item[fields["id"]]),
            "domain": read(item, "domain"),
            "title": read(item, "title"),
            "text": read(item, "text"),
        }
        for item in walk_items(items, source.get("nested"))
        if len(str(item[fields["id"]]).split(".")) >= source.get("id_parts", 1)
    ]


def publisher_of(metadata: dict) -> str:
    """Name the party holding the author role, else the publisher role."""
    parties = {party["uuid"]: party for party in metadata.get("parties", [])}
    for role in ("author", "publisher"):
        for responsible in metadata.get("responsible-parties", []):
            if responsible["role-id"] != role:
                continue
            party = parties[responsible["party-uuids"][0]]
            return party.get("short-name") or party.get("name", "")
    return ""


def build_meta(metadata: dict, overrides: dict) -> dict:
    date = (
        metadata.get("published")
        or metadata.get("last-modified")
        or metadata.get("generated")
    )
    meta = {
        "title": metadata.get("title") or metadata.get("source", ""),
        "publisher": publisher_of(metadata),
        "version": str(metadata.get("version", "")),
        "year_published": int(str(date)[:4]) if date else None,
    }
    return meta | overrides


def build_entry(source: dict, document: dict) -> dict:
    if "items" in source:
        metadata = document.get("metadata", {})
        requirements = reshape(flat_requirements(document, source), source)
    elif "catalog" in document:
        metadata = document["catalog"]["metadata"]
        requirements = oscal_requirements(
            document["catalog"],
            source.get("classes"),
            source.get("label_prefix", ""),
            source.get("domain_depth", 0),
            source.get("statement_class"),
        )
        requirements = reshape(requirements, source)
    else:
        raise ValueError("not an OSCAL catalogue: set 'items' and 'fields'")

    if not requirements:
        raise ValueError("no requirements found: check 'classes' or 'items'")
    counts = Counter(requirement["id"] for requirement in requirements)
    duplicates = sorted(key for key, count in counts.items() if count > 1)
    if duplicates:
        raise ValueError(f"duplicate ids: {', '.join(duplicates[:10])}")
    empty = [r["id"] for r in requirements if not (r["title"] or r["text"])]
    if empty:
        raise ValueError(f"no title or text: {', '.join(empty[:10])}")

    return {
        "meta": build_meta(metadata, source.get("meta", {})),
        "requirements": requirements,
    }


def write_frameworks(path: Path, frameworks: dict) -> None:
    temporary = path.with_suffix(".json.tmp")
    with temporary.open("w", encoding="utf-8", newline="\n") as handle:
        json.dump({"framework": frameworks}, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    temporary.replace(path)


def read_sources(path: Path) -> list[dict]:
    """Read the source list; `---` separators between entries are allowed."""
    with path.open(encoding="utf-8") as handle:
        sources = [s for doc in yaml.safe_load_all(handle) if doc for s in doc]
    counts = Counter(source["ref"] for source in sources)
    duplicates = [ref for ref, count in counts.items() if count > 1]
    if duplicates:
        raise ValueError(f"duplicate ref in {path.name}: {', '.join(duplicates)}")
    return sources


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--sources", type=Path, default=HERE / "oscal.yaml")
    parser.add_argument("--output", type=Path, default=HERE / "framework.json")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    frameworks = {}
    if args.output.exists():
        with args.output.open(encoding="utf-8") as handle:
            frameworks = json.load(handle)["framework"]

    failed = 0
    for source in read_sources(args.sources):
        ref = source["ref"]
        try:
            entry = build_entry(source, fetch(source["oscal"]))
        except (OSError, ValueError, KeyError) as error:
            # The existing entry, if any, is kept rather than lost.
            logger.error("%s: skipped: %r", ref, error)
            failed += 1
            continue
        frameworks.pop(ref, None)
        frameworks[ref] = entry
        logger.info("%s: %d requirements", ref, len(entry["requirements"]))

    write_frameworks(args.output, frameworks)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
