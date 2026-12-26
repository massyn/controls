"""Check controls.json: your own controls, and what each of them supports.

`parameters` defines the blanks a control may use: either a list of allowed
values, or "duration" (a number then h, d, w or m for hours to months).

A control's `text` and `measure` name blanks as {blank}. Each entry under
`supports` lists requirement ids from references.json under each framework. Each id
holds the blanks the requirement fills, using one value or a list (read as "any of
these"), or {} for none. A blank left out means the requirement does not say.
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


def unique_keys(pairs: list[tuple[str, object]]) -> dict:
    """JSON keeps the last of two identical keys without a word, so refuse them."""
    counts = Counter(key for key, _ in pairs)
    if repeated := [key for key, n in counts.items() if n > 1]:
        raise ValueError(f"key used twice in one object: {', '.join(repeated)}")
    return dict(pairs)


def check(document: dict, references: dict) -> list[str]:
    """Return what is wrong with a controls document."""
    errors: list[str] = []
    parameters = document["parameters"]
    known = {ref: set(identifiers) for ref, identifiers in references.items()}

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

        links = [
            (ref, identifier, values)
            for ref, requirements in control["supports"].items()
            for identifier, values in requirements.items()
        ]
        for ref, identifier, values in links:
            where = f"{name} -> {ref} {identifier}"
            if ref not in known:
                errors.append(f"{where}: no such framework")
            elif identifier not in known[ref]:
                errors.append(f"{where}: no such requirement")
            for blank, value in values.items():
                if blank not in blanks or blank not in parameters:
                    errors.append(f"{where}: the control has no {{{blank}}} to fill")
                elif problem := value_problem(blank, value, parameters[blank]):
                    errors.append(f"{where}: {problem}")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--controls", type=Path, default=HERE / "controls.json")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    try:
        with args.controls.open(encoding="utf-8") as handle:
            document = json.load(handle, object_pairs_hook=unique_keys)
        with (HERE / "references.json").open(encoding="utf-8") as handle:
            references = json.load(handle, object_pairs_hook=unique_keys)
        errors = check(document, references)
    except (OSError, ValueError, KeyError):
        logger.exception("could not check %s", args.controls.name)
        return 1

    for message in errors:
        logger.error(message)
    logger.info("%d controls, %d errors", len(document["controls"]), len(errors))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
