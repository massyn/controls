# Frameworks and the site

For anyone adding a framework, or changing the browser or the published site.

## `framework.json`

Every framework is reduced to the same shape: some metadata and a flat list of requirements.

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
      "requirements": [
        {
          "id": "PR.AA-03",
          "domain": "PROTECT",
          "title": "",
          "text": "Users, services, and hardware are authenticated."
        }
      ]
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
| `requirements` | array | Every requirement, control or other item the framework has |
| `requirements[].id` | string | The publisher's own identifier |
| `requirements[].domain` | string | The publisher's top-level grouping. `""` if there is none |
| `requirements[].title` | string | Short name. `""` if the framework has none |
| `requirements[].text` | string | The statement, as the source words it |

- `id` is unique within its framework. The reference and `id` together identify a requirement across the file.
- Keep the publisher's numbering. Do not renumber or invent ids for published items.
- Each entry needs a `title` or a `text` that is not empty.
- A new version of a framework is a new reference. Do not overwrite the old one.
- `id` and `version` are always strings.
- Licensed wording is copied as it is, so `framework.json` is never committed.

## Build it

```bash
python build_framework.py
```

The script reads `oscal.yaml`. Each run replaces the entry for each source's `ref` and leaves all other entries alone. The optional keys that describe a source's shape are documented at the top of [build_framework.py](../build_framework.py).

## The browser

`web/` reads `controls.json`. A local copy also reads `framework.json` if it exists, and then shows each framework in full. The published site shows only the references of the requirements our controls support. Each screen is a module in `web/views/`; those in the menu are listed in `web/app.js`.

| Screen | Shows |
|---|---|
| Controls | The opening screen: our controls in a table, filtered by framework, domain, area (the `function` field) and text. Searching a reference such as `7.3` finds the controls that support it |
| One control | Its wording and a map of the requirements it supports, with a list to switch control. `#/controls?id=VM-005` |
| Framework | One framework, by domain, including requirements no control supports. Only where `framework.json` exists |
| About | The test for a control, the blanks and the downloads |

Press Ctrl+F5 after a change, as the browser caches the scripts.

## Publishing

`.github/workflows/pages.yml` publishes to GitHub Pages on every push to `main`. The repository's Pages source must be set to **GitHub Actions**.

The site is built from `web/` and `controls.json` alone. It fetches nothing from a publisher and holds no framework wording.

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
