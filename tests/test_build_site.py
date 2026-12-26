"""The site is built from our own files, with no framework wording."""

import csv

from build_site import build


def test_the_site_publishes_only_our_own_data(tmp_path):
    site = tmp_path / "site"

    build(site)

    data = sorted(p.name for p in site.iterdir() if p.suffix in (".json", ".csv"))
    assert data == [
        "controls.csv",
        "controls.json",
        "mappings.csv",
        "references.json",
    ]
    assert "data-frameworks" not in (site / "index.html").read_text(encoding="utf-8")
    with (site / "mappings.csv").open(encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert rows and all(row["framework"] and row["requirement_id"] for row in rows)
