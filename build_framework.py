"""Build framework.json from the sources listed in oscal.yaml.

Each source has `title`, `oscal` (URL of a JSON or YAML file) and `ref`. The entry for
`ref` in framework.json is replaced; every other entry is left alone.

The requirement ids of each framework are also written to references.json, which
holds no wording and is committed: check_controls.py validates against it.

Every framework comes out as domains, holding controls, holding requirements, each
keyed by the publisher's id and each with a `title` and, optionally, a `text`.
Where a framework has no level between a domain and a requirement, the requirement
is also its own control.

Optional keys, for sources of different shapes:

  classes: [subcategory]   OSCAL catalogues: which control classes are
                           requirements. Default: controls with no children.
  label_prefix: "..."      OSCAL catalogues: text to drop from the front of a
                           requirement's label to leave the publisher's id.
  heading_prefix: "..."    The same, for the label of a domain or control.
  heading_ids:             OSCAL catalogues: the publisher's id for a heading
    a5: A.5                that has no label.
  domain_depth: 0          OSCAL catalogues: which heading above a requirement
                           is its domain, counting from the top (0).
  statement_class: "..."   OSCAL catalogues: keep only statements of this class.
  unwrap: true             Join lines that the file has hard-wrapped.
  items: controls          Not an OSCAL catalogue: dotted path to a list.
  nested: controls         Key under which an item holds further items.
  id_parts: 3              Only ids with at least this many dotted parts are
                           requirements; shorter ones are headings.
  control_parts: 2         With `items`: how many dotted parts of a requirement's
                           id make its control's id.
  fields:                  Keys to read from each item of `items`. `id` is
    id: scf_id             required; leave out any other to skip it.
    title: scf_control_name
    domain: scf_domain     Domain name, unless `domains` gives it.
    domain_id: ...         Domain id. Default: the first part of the id.
  domains:                 With `items`: domain names keyed by domain id. The
    "1": "..."             requirements are sorted by id.
  domain_list:             With `items`: a list in the file that describes the
    items: domains         domains: where it is, and the keys holding each
    id: identifier         domain's id and text.
    text: principles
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
    node: dict, headings: tuple[dict, ...] = ()
) -> Iterator[tuple[dict, tuple[dict, ...]]]:
    """Yield every control with the groups and controls above it."""
    for group in node.get("groups", []):
        yield from walk_controls(group, (*headings, group))
    for control in node.get("controls", []):
        yield control, headings
        yield from walk_controls(control, (*headings, control))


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


def identifier_of(node: dict, prefix: str) -> str:
    # A label with spaces is a display heading, not an identifier.
    label = label_of(node).removeprefix(prefix)
    return label if label and " " not in label else node["id"]


def statement_of(
    node: dict, params: dict, names: tuple[str, ...], only_class: str | None = None
) -> str:
    lines = [
        line
        for part in node.get("parts", [])
        if part["name"] in names
        and (only_class is None or part.get("class") == only_class)
        for line in prose(part)
    ]
    return fill_params("\n".join(lines), params)


def heading(identifier: str, title: str, text: str = "") -> dict:
    return {"id": identifier, "title": title, "text": text}


def oscal_requirements(catalog: dict, source: dict) -> list[dict]:
    """Return every requirement with the domain and control it sits under."""
    classes = source.get("classes")
    depth = source.get("domain_depth", 0)
    controls = list(walk_controls(catalog))
    params = {
        param["id"]: param
        for node in [catalog, *(control for control, _ in controls)]
        for param in node.get("params", [])
    }

    def wanted(node: dict) -> bool:
        if "groups" in node:
            return False
        return node.get("class") in classes if classes else not node.get("controls")

    def heading_of(node: dict) -> dict:
        identifier = source.get("heading_ids", {}).get(node["id"]) or identifier_of(
            node, source.get("heading_prefix", "")
        )
        # A heading that is also a requirement keeps its wording there.
        text = (
            ""
            if wanted(node)
            else statement_of(node, params, ("statement", "overview"))
        )
        title = node.get("title", "").removeprefix(f"{identifier} - ")
        return heading(identifier, title, text)

    requirements = []
    for control, headings in controls:
        if not wanted(control) or is_withdrawn(control):
            continue
        identifier = identifier_of(control, source.get("label_prefix", ""))
        title = control.get("title", "")
        # Some catalogues repeat the id as the title, which means "no title".
        if title in (control["id"], identifier):
            title = ""
        text = statement_of(
            control, params, ("statement",), source.get("statement_class")
        )
        above = headings[depth:]
        requirements.append(
            {
                "id": identifier,
                "title": title,
                "text": text,
                "domain": heading_of(above[0]),
                "control": (
                    heading_of(above[1])
                    if len(above) > 1
                    else heading(identifier, title or text)
                ),
            }
        )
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
        value = str(item.get(fields[name]) or "").strip() if name in fields else ""
        return WRAP.sub(" ", value) if source.get("unwrap") else value

    every = {
        str(item[fields["id"]]): item
        for item in walk_items(items, source.get("nested"))
    }
    domain_texts = {}
    if listed := source.get("domain_list"):
        domain_texts = {
            str(row[listed["id"]]): str(row.get(listed["text"]) or "").strip()
            for row in document[listed["items"]]
        }

    requirements = []
    for item in walk_items(items, source.get("nested")):
        identifier = str(item[fields["id"]])
        parts = identifier.split(".")
        if len(parts) < source.get("id_parts", 1):
            continue
        domain_id = read(item, "domain_id") or parts[0]
        domain = (
            source["domains"][domain_id]
            if "domains" in source
            else read(item, "domain")
        )
        control_id = ".".join(parts[: source["control_parts"]])
        control = every[control_id]
        is_requirement = len(control_id.split(".")) >= source.get("id_parts", 1)
        requirements.append(
            {
                "id": identifier,
                "title": read(item, "title"),
                "text": read(item, "text"),
                "domain": heading(domain_id, domain, domain_texts.get(domain_id, "")),
                "control": heading(
                    control_id,
                    read(control, "title"),
                    "" if is_requirement else read(control, "text"),
                ),
            }
        )
    if "domains" in source:
        requirements.sort(key=lambda requirement: natural(requirement["id"]))
    return requirements


def entry_of(identifier: str, title: str, text: str) -> dict:
    """A title is required; where there is none, the statement is the title."""
    if not title:
        title, text = text, ""
    if not title:
        raise ValueError(f"no title or text: {identifier}")
    return (
        {"title": title, "text": text} if text and text != title else {"title": title}
    )


def place(level: dict, node: dict, children: str) -> dict:
    """Return the domain or control for `node` in `level`, adding it if it is new."""
    entry = entry_of(node["id"], node["title"], node["text"])
    found = level.setdefault(node["id"], entry | {children: {}})
    if found["title"] != entry["title"]:
        raise ValueError(f"two headings share the id {node['id']}")
    return found


def nest(requirements: list[dict]) -> dict:
    """Arrange requirements as domains, holding controls, holding requirements."""
    domains: dict[str, dict] = {}
    seen: set[str] = set()
    control_domains: dict[str, str] = {}
    for requirement in requirements:
        identifier = requirement["id"]
        if identifier in seen:
            raise ValueError(f"duplicate ids: {identifier}")
        seen.add(identifier)
        domain_id, control_id = (
            requirement["domain"]["id"],
            requirement["control"]["id"],
        )
        if control_domains.setdefault(control_id, domain_id) != domain_id:
            raise ValueError(f"control {control_id} is in two domains")
        domain = place(domains, requirement["domain"], "controls")
        control = place(domain["controls"], requirement["control"], "requirements")
        control["requirements"][identifier] = entry_of(
            identifier, requirement["title"], requirement["text"]
        )
    return domains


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
        requirements = flat_requirements(document, source)
    elif "catalog" in document:
        metadata = document["catalog"]["metadata"]
        requirements = oscal_requirements(document["catalog"], source)
    else:
        raise ValueError("not an OSCAL catalogue: set 'items' and 'fields'")

    if not requirements:
        raise ValueError("no requirements found: check 'classes' or 'items'")
    return {
        "meta": build_meta(metadata, source.get("meta", {})),
        "domains": nest(requirements),
    }


def count_requirements(entry: dict) -> int:
    return sum(
        len(control["requirements"])
        for domain in entry["domains"].values()
        for control in domain["controls"].values()
    )


def write_frameworks(path: Path, frameworks: dict) -> None:
    temporary = path.with_suffix(".json.tmp")
    with temporary.open("w", encoding="utf-8", newline="\n") as handle:
        json.dump({"framework": frameworks}, handle, indent=2, ensure_ascii=False)
        handle.write("\n")
    temporary.replace(path)


def requirement_ids(entry: dict) -> list[str]:
    return [
        identifier
        for domain in entry["domains"].values()
        for control in domain["controls"].values()
        for identifier in control["requirements"]
    ]


def write_references(path: Path, frameworks: dict) -> None:
    """Replace each built framework's ids; any other framework listed is kept."""
    references = {}
    if path.exists():
        with path.open(encoding="utf-8") as handle:
            references = json.load(handle)
    for ref, entry in frameworks.items():
        references[ref] = requirement_ids(entry)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        json.dump(references, handle, indent=2, ensure_ascii=False)
        handle.write("\n")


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
    parser.add_argument("--references", type=Path, default=HERE / "references.json")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    frameworks = {}
    if args.output.exists():
        with args.output.open(encoding="utf-8") as handle:
            frameworks = json.load(handle)["framework"]
    # An entry in the old flat shape cannot be read any more, so it is not kept.
    for ref in [ref for ref, entry in frameworks.items() if "domains" not in entry]:
        logger.warning("%s: dropped the entry in the old format", ref)
        del frameworks[ref]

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
        logger.info("%s: %d requirements", ref, count_requirements(entry))

    write_frameworks(args.output, frameworks)
    write_references(args.references, frameworks)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
