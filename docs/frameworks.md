# Frameworks and the site

For anyone adding a framework, or changing the browser or the published site.

## `framework.json`

Every framework is reduced to the same shape: some metadata, then domains, holding controls, holding requirements. A requirement is the smallest item, and the one our controls point at.

```json
{
  "framework": {
    "CSF-2.0": {
      "meta": {
        "title": "The NIST Cybersecurity Framework",
        "publisher": "NIST",
        "version": "2.0",
        "year_published": 2024
      },
      "domains": {
        "PR": {
          "title": "PROTECT",
          "controls": {
            "PR.AA": {
              "title": "Identity Management, Authentication, and Access Control",
              "text": "...",
              "requirements": {
                "PR.AA-03": {"title": "Users, services, and hardware are authenticated."}
              }
            }
          }
        }
      }
    }
  }
}
```

| Field | Type | Description |
|---|---|---|
| `framework` | object | One entry per framework, keyed by its reference |
| reference (the key) | string | Framework name including its version, such as `CSF-2.0` |
| `meta.title` | string | Full title of the framework |
| `meta.publisher` | string | Organisation that publishes it |
| `meta.version` | string | Version of the framework |
| `meta.year_published` | integer | Year this version was published |
| `domains` | object | The publisher's top-level grouping, keyed by domain id |
| `controls` | object | In a domain: the next grouping down, keyed by control id |
| `requirements` | object | In a control: its requirements, keyed by requirement id |
| `title` | string | On every domain, control and requirement. Required |
| `text` | string | On any of them. Left out where there is nothing to add to the title |

- A requirement id is unique within its framework. The reference and the id together identify a requirement across the file. A control id is unique within its framework too.
- Where a framework has no short name for a requirement (CSF, ASD), `title` is the statement and there is no `text`.
- Where a framework has no level between a domain and a requirement (CIS, ISO 27001), each requirement is also its own control, with the same id and title.
- A requirement that has its own sub-requirements (NIST 800-53 `AC-2`, SCF `GOV-03`) is a control, and the first requirement in it.
- A fourth level is not kept: PCI DSS `3.3.1.1` sits beside `3.3.1` under control `3.3`.
- Keep the publisher's numbering. Do not renumber or invent ids for published items.
- A new version of a framework is a new reference. Do not overwrite the old one.
- `id` and `version` are always strings.
- Licensed wording is copied as it is, so `framework.json` is never committed.

## `references.json`

The valid requirement ids, as a list under each framework reference. It holds no framework wording, so it is committed, and `check_controls.py` validates `controls.json` against it. `build_framework.py` writes it; commit it when it changes.

```json
{
  "CIS-8.1": ["1.1", "1.2"]
}
```

The published site serves it beside `controls.json`, at <https://controls.massyn.net/references.json> and <https://controls.massyn.net/controls.json>.

## Build it

```bash
python build_framework.py
```

The script reads `oscal.yaml`. Each run replaces the entry for each source's `ref` and leaves all other entries alone. The optional keys that describe a source's shape are documented at the top of [build_framework.py](../build_framework.py).

## The browser

`web/` reads `controls.json`. A local copy also reads `framework.json` if it exists, and then shows each framework in full. The published site shows only the references of the requirements our controls support. Each screen is a module in `web/views/`; those in the menu are listed in `web/app.js`.

| Screen | Shows |
|---|---|
| Controls | The opening screen: our controls grouped by domain, filtered by framework, domain, area (the `function` field) and the search box in the top bar. Searching a reference such as `7.3` finds the controls that support it |
| One control | Its statement and measure beside the requirements it supports, listed under a heading for each framework. `#/controls?id=VM-005` |
| Framework | One framework, by domain, including requirements no control supports. Only where `framework.json` exists |
| About | The test for a control, the blanks, the addresses of the data files and the downloads |

Press Ctrl+F5 after a change, as the browser caches the scripts.

## Publishing

`.github/workflows/pages.yml` publishes to GitHub Pages on every push to `main`. The repository's Pages source must be set to **GitHub Actions**.

The site is built from `web/`, `controls.json` and `references.json` alone. It fetches nothing from a publisher and holds no framework wording.

To build and look at the same site locally:

```bash
python build_site.py
python -m http.server 8766 --bind 127.0.0.1 --directory _site
```

Then open <http://127.0.0.1:8766/>. The CSV downloads exist only in the built site.

After changing a script, run the tests:

```bash
python -m pip install -q -r requirements-dev.txt
python -m pytest -q
```

## Dependency updates

Dependabot opens pull requests weekly for Python packages and GitHub Actions. `.github/workflows/checks.yml` tests every pull request, and merges Dependabot's once the tests pass. That includes major versions. The tests do not exercise the publish steps, so check the next publish after an Actions update.
