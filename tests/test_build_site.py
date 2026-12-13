"""Licensed wording must never reach the published framework.json."""

import json

import pytest

from build_site import public_frameworks

ENTRY = {
    "meta": {
        "title": "A framework",
        "publisher": "Someone",
        "version": "1",
        "year_published": 2024,
        "summary": "SECRET",
    },
    "requirements": [
        {
            "id": "1.1",
            "domain": "SECRET",
            "title": "SECRET",
            "text": "SECRET",
            "guidance": "SECRET",
        }
    ],
}


@pytest.mark.parametrize("source", [{"ref": "A"}, {"ref": "A", "publish": "ids"}])
def test_only_ids_are_published_unless_the_source_says_full(source):
    published = public_frameworks([source], {"A": ENTRY})

    assert "SECRET" not in json.dumps(published)
    assert published["A"]["requirements"][0]["id"] == "1.1"


def test_full_wording_is_published_with_its_licence():
    source = {"ref": "A", "publish": "full", "licence": "CC BY 4.0"}

    published = public_frameworks([source], {"A": ENTRY})["A"]

    assert published["requirements"] == ENTRY["requirements"]
    assert published["meta"]["licence"] == "CC BY 4.0"


def test_a_framework_that_oscal_yaml_does_not_list_is_left_out():
    published = public_frameworks([{"ref": "A"}], {"A": ENTRY, "B": ENTRY})

    assert list(published) == ["A"]


@pytest.mark.parametrize(
    "source",
    [
        {"ref": "A", "publish": "full"},
        {"ref": "A", "publish": "Full", "licence": "x"},
        {"ref": "B"},
    ],
)
def test_a_doubtful_source_stops_the_build(source):
    with pytest.raises(ValueError):
        public_frameworks([source], {"A": ENTRY})
