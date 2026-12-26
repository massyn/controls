"""Build the public site into _site/ from web/ and controls.json.

The site needs nothing fetched from a publisher. It shows our controls and the
references of the requirements they support, so no framework wording is published.
"""

from __future__ import annotations

import argparse
import csv
import json
import logging
import shutil
import sys
from pathlib import Path

logger = logging.getLogger("build_site")

HERE = Path(__file__).parent
OUTPUT = HERE / "_site"

# Says where the web app finds its data. Only a local copy looks for framework.json.
LOCAL_PAGE = 'data-root="../" data-frameworks="framework.json"'
SITE_PAGE = 'data-root="./"'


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
        headings,
        [[c[key] for key in headings] for c in controls],
    )
    write_csv(
        folder / "mappings.csv",
        ["control_id", "control_title", "framework", "requirement_id", "values"],
        [
            [
                control["id"],
                control["title"],
                ref,
                identifier,
                "; ".join(
                    f"{blank}={', '.join(v) if isinstance(v, list) else v}"
                    for blank, v in values.items()
                ),
            ]
            for control in controls
            for ref, requirements in control["supports"].items()
            for identifier, values in requirements.items()
        ],
    )


def build(output: Path) -> None:
    with (HERE / "controls.json").open(encoding="utf-8") as handle:
        controls = json.load(handle)["controls"]

    # Start afresh, so that nothing from an earlier build is published.
    if output.exists():
        shutil.rmtree(output)
    shutil.copytree(HERE / "web", output)

    index = output / "index.html"
    page = index.read_text(encoding="utf-8")
    if LOCAL_PAGE not in page:
        raise ValueError(f"web/index.html no longer has {LOCAL_PAGE}")
    index.write_text(
        page.replace(LOCAL_PAGE, SITE_PAGE), encoding="utf-8", newline="\n"
    )

    for name in ("controls.json", "references.json"):
        shutil.copyfile(HERE / name, output / name)
    write_downloads(output, controls)
    logger.info("built %s with %d controls", output.name, len(controls))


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
