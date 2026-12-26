# Control library

A set of security controls with technical checks behind them, written for people who have to measure whether security is working. Browse it at <https://massyn.github.io/controls/>.

This is our own set of controls. It is not a merge of the published frameworks.

## The test for a control

**The data appears on its own, because a system is doing the work.** If someone has to type it into a register or spreadsheet so that it can be measured, it is not a control here.

| In | Out |
|---|---|
| Patching, agent coverage, MFA, backups, logging, TLS | Policies, diagrams and plans |
| Training completion (HR and training systems) | Governance, resourcing and risk reviews |
| Incident reporting and review (incident tickets) | Supplier contracts and due diligence |
| Baselines (asset inventory against the compliance scanner) | Design reviews, rule reviews, exercises |
| Supplier assurance and posture monitoring (third party risk tools) | |

- A yes or no measure is fine. Manual record keeping is the problem.
- A record that a tool holds as part of doing the work, such as an assessment in a third party risk platform, passes. A register kept only to be measured does not.
- Access reviews, restore tests and restore times stay only where a system records the result.
- An exception or risk acceptance is not a control.
- End-of-life technology is asset management, not vulnerability management.
- Anything secret that grants access (password, token, key) is a credential. Controls are not split by kind of secret.
- Published frameworks are a reference. A requirement with no control is expected, and a control is never added to close a coverage gap.

## What is in a control

Each control has an id, a title, a statement, a measure and the requirements it helps to meet. Words in braces are blanks you fill in for your own organisation:

> Patch {severity} vulnerabilities in {component} on {scope} within {timeframe}.

The controls live in [controls.json](controls.json). The site also offers them as CSV files.

The mappings to frameworks are our own judgement. No publisher has endorsed them.

## Work on it locally

You need Python. `build_framework.py` downloads the frameworks from their publishers or from community copies, so that you can read their wording and check the mappings. The site does not need it.

```bash
python -m pip install -q -r requirements.txt
python build_framework.py
python check_controls.py
python -m http.server 8765 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8765/web/>.

## Layout

| Path | Holds |
|---|---|
| `controls.json` | The controls, written by hand |
| `oscal.yaml` | Where each framework comes from |
| `build_framework.py` | Builds `framework.json` from those sources |
| `references.json` | The valid requirement ids of each framework, written by `build_framework.py` |
| `check_controls.py` | Checks `controls.json` |
| `build_site.py` | Builds the public site into `_site/` |
| `web/` | The browser, in plain JavaScript with no build step |
| `tests/` | Tests for the scripts |

`framework.json` is generated and is never committed, because some frameworks have licensed wording. The site shows only the references of the requirements our controls support.

## Documentation

- [Writing controls](docs/controls.md): how to add or change a control, and the rules `controls.json` follows.
- [Frameworks and the site](docs/frameworks.md): the `framework.json` format, building it, and publishing.

## Licence

[MIT](LICENSE). Each framework belongs to its publisher.
