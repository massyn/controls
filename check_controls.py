"""Check controls.json: your own controls, and what each of them supports.

`parameters` defines the blanks a control may use: either a list of allowed
values, or "duration" (a number then h, d, w or m for hours to months).

A control's `text` and `measure` name blanks as {blank}. Each entry under
`supports` links a requirement in framework.json and may fill blanks in `with`,
using one value or a list (read as "any of these"). A blank left out means the
requirement does not say.
"""

from __future__ import annotations

import argparse
import json
import logging
import re
import sys
from collections import Counter
from pathlib import Path

logger = logging.getLogger("check_controls")

HERE = Path(__file__).parent
BLANK = re.compile(r"\{([^{}]*)\}")
DURATION = re.compile(r"[1-9]\d*[hdwm]")


def value_problem(name: str, value: object, allowed: list | str) -> str | None:
    """Say what is wrong with the value given to a blank, if anything."""
    if allowed == "duration":
        if isinstance(value, str) and DURATION.fullmatch(value):
            return None
        return f"{name} must be a duration such as 48h or 14d, not {value!r}"
    values = value if isinstance(value, list) else [value]
    unknown = [item for item in values if item not in allowed]
    if unknown or not values:
        return f"{name} has no value {unknown or value!r}: use one of {allowed}"
    return None


def check(document: dict, frameworks: dict) -> tuple[list[str], list[str]]:
    """Return (errors, warnings) for a controls document."""
    errors: list[str] = []
    unloaded: Counter[str] = Counter()
    parameters = document["parameters"]
    known = {
        ref: {requirement["id"] for requirement in entry["requirements"]}
        for ref, entry in frameworks.items()
    }

    counts = Counter(control["id"] for control in document["controls"])
    errors += [f"{key}: id used {n} times" for key, n in counts.items() if n > 1]

    for control in document["controls"]:
        name = control["id"]
        blanks = set(BLANK.findall(control["text"]))
        errors += [
            f"{name}: {{{blank}}} is not in parameters"
            for blank in sorted(blanks - set(parameters))
        ]
        errors += [
            f"{name}: measure uses {{{blank}}}, which the text does not"
            for blank in sorted(set(BLANK.findall(control["measure"])) - blanks)
        ]

        for support in control["supports"]:
            ref, identifier = support["requirement"]
            where = f"{name} -> {ref} {identifier}"
            if ref not in known:
                unloaded[ref] += 1
            elif identifier not in known[ref]:
                errors.append(f"{where}: no such requirement")
            for blank, value in support.get("with", {}).items():
                if blank not in blanks or blank not in parameters:
                    errors.append(f"{where}: the control has no {{{blank}}} to fill")
                elif problem := value_problem(blank, value, parameters[blank]):
                    errors.append(f"{where}: {problem}")

    warnings = [
        f"{ref} is not in framework.json: {total} links not checked"
        for ref, total in unloaded.items()
    ]
    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--controls", type=Path, default=HERE / "controls.json")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    try:
        with args.controls.open(encoding="utf-8") as handle:
            document = json.load(handle)
        # Not in git, so a fresh clone and CI have none: links are then reported
        # as unchecked and everything else is still checked.
        frameworks = {}
        if (path := HERE / "framework.json").exists():
            with path.open(encoding="utf-8") as handle:
                frameworks = json.load(handle)["framework"]
        errors, warnings = check(document, frameworks)
    except (OSError, ValueError, KeyError):
        logger.exception("could not check %s", args.controls.name)
        return 1

    for message in warnings:
        logger.warning(message)
    for message in errors:
        logger.error(message)
    logger.info("%d controls, %d errors", len(document["controls"]), len(errors))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
