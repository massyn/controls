"""Build the public site into _site/ from web/, controls.json and framework.json.

This repository is public, but some frameworks are licensed. Each source in
oscal.yaml says what may be published:

  publish: ids    The default. The requirement identifiers only.
  publish: full   The wording too. `licence` must then say on what terms.

The published framework.json is built from the fields named here and nothing
else, so wording cannot slip through in a field added later.
"""

from __future__ import annotations

import argparse
import csv
import json
import logging
import shutil
import sys
from pathlib import Path

from build_framework import read_sources

logger = logging.getLogger("build_site")

HERE = Path(__file__).parent
OUTPUT = HERE / "_site"

LEVELS = ("ids", "full")
META = ("title", "publisher", "version", "year_published")
# Says where the web app finds its data, relative to index.html.
LOCAL_ROOT = 'data-root="../"'
SITE_ROOT = 'data-root="./"'


def public_entry(source: dict, entry: dict) -> dict:
    """Return the part of one framework that its source allows to be published."""
    ref = source["ref"]
    level = source.get("publish", "ids")
    if level not in LEVELS:
        raise ValueError(f"{ref}: publish must be one of {LEVELS}, not {level!r}")

    meta = {key: entry["meta"].get(key) for key in META}
    meta["wording"] = level
    if level == "full":
        if not source.get("licence"):
            raise ValueError(f"{ref}: publish: full needs a licence")
        meta["licence"] = source["licence"]
        requirements = entry["requirements"]
    else:
        requirements = [
            {"id": item["id"], "domain": "", "title": "", "text": ""}
            for item in entry["requirements"]
        ]
    return {"meta": meta, "requirements": requirements}


def public_frameworks(sources: list[dict], frameworks: dict) -> dict:
    """Publish the frameworks listed in oscal.yaml; any other entry is left out."""
    missing = [s["ref"] for s in sources if s["ref"] not in frameworks]
    if missing:
        raise ValueError(f"not in framework.json: {', '.join(missing)}")
    return {s["ref"]: public_entry(s, frameworks[s["ref"]]) for s in sources}


def write_csv(path: Path, headings: list[str], rows: list[list[str]]) -> None:
    # The byte order mark makes Excel read the file as UTF-8.
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle)
        writer.writerow(headings)
        writer.writerows(rows)


def write_downloads(folder: Path, controls: list[dict]) -> None:
    """Write the controls, and what each supports, as tables."""
    headings = ["id", "domain", "function", "title", "text", "measure"]
    write_csv(
        folder / "controls.csv",
        [*headings, "metrics"],
        [
            [*(c[key] for key in headings), "; ".join(c.get("metrics", []))]
            for c in controls
        ],
    )
    write_csv(
        folder / "mappings.csv",
        ["control_id", "control_title", "framework", "requirement_id", "values"],
        [
            [
                control["id"],
                control["title"],
                *support["requirement"],
                "; ".join(
                    f"{blank}={', '.join(v) if isinstance(v, list) else v}"
                    for blank, v in support.get("with", {}).items()
                ),
            ]
            for control in controls
            for support in control["supports"]
        ],
    )


def build(output: Path) -> None:
    with (HERE / "controls.json").open(encoding="utf-8") as handle:
        controls = json.load(handle)["controls"]
    with (HERE / "framework.json").open(encoding="utf-8") as handle:
        frameworks = json.load(handle)["framework"]
    published = public_frameworks(read_sources(HERE / "oscal.yaml"), frameworks)

    # Start afresh, so that nothing from an earlier build is published.
    if output.exists():
        shutil.rmtree(output)
    shutil.copytree(HERE / "web", output)

    index = output / "index.html"
    page = index.read_text(encoding="utf-8")
    if LOCAL_ROOT not in page:
        raise ValueError(f"web/index.html no longer has {LOCAL_ROOT}")
    index.write_text(
        page.replace(LOCAL_ROOT, SITE_ROOT), encoding="utf-8", newline="\n"
    )

    shutil.copyfile(HERE / "controls.json", output / "controls.json")
    with (output / "framework.json").open("w", encoding="utf-8") as handle:
        json.dump({"framework": published}, handle, ensure_ascii=False)
    write_downloads(output, controls)

    for ref, entry in published.items():
        logger.info("%s: published %s", ref, entry["meta"]["wording"])


def main() -> int:
    argparse.ArgumentParser(description=__doc__.splitlines()[0]).parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        build(OUTPUT)
    except (OSError, ValueError, KeyError):
        logger.exception("could not build the site")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
