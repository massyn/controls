# Writing controls

For anyone adding or changing a control in `controls.json`. Read [the test for a control](../README.md#the-test-for-a-control) first.

## Add or change controls

1. Pick one domain, or one framework to compare against.
2. List what is not covered. Apply the test before proposing anything. The metric library that `metrics` refers to shows what data can already be collected. It is kept outside this repository.
3. Propose a table: id, title, text, measure, and the system the data comes from. Agree it before editing `controls.json`.
4. Add the agreed controls, then link each one to every framework in `framework.json`. Read the requirement's text before linking, not only its heading.
5. Run `python check_controls.py`, then look at the result [in the browser](../README.md#work-on-it-locally).

## The file

`controls.json` is written by hand and committed. It is not an OSCAL file.

```json
{
  "parameters": {
    "component": ["applications", "operating systems"],
    "scope": ["internet-facing", "servers"],
    "timeframe": "duration"
  },
  "controls": [
    {
      "id": "VM-005",
      "domain": "Vulnerability Management",
      "function": "Protect",
      "title": "Patch your systems",
      "text": "Patch vulnerabilities in {component} on {scope} within {timeframe}.",
      "measure": "% of vulnerabilities in {component} on {scope} patched within {timeframe}",
      "metrics": ["vulnerability_critical_aged_mde"],
      "supports": [
        {"requirement": ["CIS-8.1", "7.3"], "with": {"component": "operating systems", "timeframe": "1m"}}
      ]
    }
  ]
}
```

A `duration` is a number followed by `h`, `d`, `w` or `m`, for hours, days, weeks or months.

## Rules

- Once committed, an `id` never changes and is never reused. Before that, each domain is numbered from `001` without gaps.
- Within a domain, controls are in the order the work is done. You cover assets and find what is exploitable before you patch.
- `function` is a NIST CSF 2.0 function: Govern, Identify, Protect, Detect, Respond or Recover. `function` and `domain` are fields, so a control can move without breaking links.
- Every control has a `measure` that says what is counted, and a system that the count comes from.
- Write statements in your own words. This file is public, so it must not hold licensed wording.
- Scope, severity, component and timeframe are blanks, not reasons for a new control. A new duty (a new verb) is a new control.
- `supports` is our own judgement that a control helps to meet a requirement. It is the only record of how requirements relate.
- A blank left out of `with` means the requirement does not say. A list means any of its values.
- `metrics` names the metrics that measure all or part of the control, by file name without `.sql`. Leave it out where there is none. `check_controls.py` does not check it.
- Run `python check_controls.py` after every change. It checks the mappings only where `framework.json` exists, which `python build_framework.py` creates. The checks on GitHub do not have it, so run this before you commit.

## Add a value to `scope`

The `scope` list is expected to grow. When a requirement names a kind of thing that no value covers, add the value to `parameters.scope` and say that you have done so. Do not force it into a value that does not fit.

- Check that no existing value already means the same thing.
- Name a set of things that can be counted from an asset inventory, in lower case and plural.
- Do not rename or remove a value that is in use.
