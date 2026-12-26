"""Requirements come out under their domain and control, each with a title."""

import json

import pytest

from build_framework import (
    count_requirements,
    nest,
    oscal_requirements,
    requirement_ids,
)
from check_controls import check, unique_keys


def statement(prose):
    return [{"name": "statement", "prose": prose}]


CATALOG = {
    "groups": [
        {
            "id": "ac",
            "title": "Access Control",
            "props": [{"name": "label", "value": "AC"}],
            "controls": [
                {
                    "id": "AC-2",
                    "title": "Account Management",
                    "parts": statement("Manage accounts."),
                    "controls": [
                        {
                            "id": "AC-2(1)",
                            "title": "AC-2(1)",
                            "parts": statement("Automate."),
                        }
                    ],
                }
            ],
        }
    ]
}


def domains():
    source = {"classes": [None]}
    return nest(oscal_requirements(CATALOG, source))


def test_a_parent_requirement_is_the_control_of_its_children():
    control = domains()["AC"]["controls"]["AC-2"]

    assert control["title"] == "Account Management"
    assert "text" not in control
    assert list(control["requirements"]) == ["AC-2", "AC-2(1)"]


def test_the_statement_is_the_title_where_there_is_none():
    requirement = domains()["AC"]["controls"]["AC-2"]["requirements"]["AC-2(1)"]

    assert requirement == {"title": "Automate."}


def test_a_requirement_id_is_used_once():
    requirements = oscal_requirements(CATALOG, {"classes": [None]})

    with pytest.raises(ValueError, match="duplicate ids"):
        nest(requirements + requirements[:1])


def test_controls_are_checked_against_the_reference_list():
    entry = {"domains": domains()}
    supports = {"X": {"AC-2(1)": {}, "AC-9": {}}, "Y": {"1": {}}}
    control = {"id": "A-001", "text": "t", "measure": "m", "supports": supports}
    references = {"X": requirement_ids(entry)}

    errors = check({"parameters": {}, "controls": [control]}, references)

    assert count_requirements(entry) == 2
    assert errors == [
        "A-001 -> X AC-9: no such requirement",
        "A-001 -> Y 1: no such framework",
    ]


def test_a_key_used_twice_is_refused():
    with pytest.raises(ValueError, match="used twice"):
        json.loads('{"7.3": {}, "7.3": {}}', object_pairs_hook=unique_keys)
