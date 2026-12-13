// Loads framework.json and controls.json, and searches the requirements.

import { linkUp } from "./graph.js";

// The data sits one level up in the repository, and beside index.html on the built site.
const ROOT = new URL(document.documentElement.dataset.root ?? "../", document.baseURI);

/** The address of a data file or download. */
export const dataUrl = (name) => new URL(name, ROOT).href;

/** The name our own controls go by, alongside the publishers' frameworks. */
export const OURS = "Our controls";

export async function loadData() {
  const response = await fetch(dataUrl("framework.json"), { cache: "no-store" });
  if (!response.ok) throw new Error(`framework.json: HTTP ${response.status}`);
  const { framework } = await response.json();
  const { controls, parameters } = await loadControls();

  // Our controls are browsed like any other framework, and listed first.
  const entries = Object.entries(framework);
  if (controls.length) {
    entries.unshift([OURS, { meta: { title: "Controls we define ourselves" }, requirements: controls }]);
  }

  const frameworks = entries.map(([ref, { meta, requirements }]) => ({
    ref,
    meta,
    domains: [...new Set(requirements.map((item) => item.domain).filter(Boolean))],
    requirements: requirements.map((item) => ({
      ...item,
      ref,
      // <ref> + id identifies a requirement across the whole file.
      key: `${ref}|${item.id}`,
      haystack: [item.id, item.domain, item.function, item.title, item.text, item.measure]
        .filter(Boolean)
        .join("\n")
        .toLowerCase(),
    })),
  }));

  const requirements = frameworks.flatMap((item) => item.requirements);
  const byKey = new Map(requirements.map((item) => [item.key, item]));
  const links = linkUp(controls, OURS, byKey);
  for (const item of requirements) item.links = links.get(item.key)?.size ?? 0;

  return { frameworks, requirements, byKey, links, parameters };
}

/** controls.json is optional: without it the frameworks can still be browsed. */
async function loadControls() {
  const response = await fetch(dataUrl("controls.json"), { cache: "no-store" });
  if (response.status === 404) return { controls: [], parameters: {} };
  if (!response.ok) throw new Error(`controls.json: HTTP ${response.status}`);
  return response.json();
}

/** The address of a requirement on the Map screen. */
export function mapHref(item, hide = "") {
  const params = new URLSearchParams({ ref: item.ref, id: item.id });
  if (hide) params.set("hide", hide);
  return `#/map?${params}`;
}

/** Split a query into words; text in double quotes stays together as a phrase. */
export function parseQuery(query) {
  return [...query.toLowerCase().matchAll(/"([^"]+)"|([^\s"]+)/g)].map((match) => match[1] ?? match[2]);
}

/** Return the requirements that contain every term. */
export function search(requirements, terms) {
  return requirements.filter((item) => terms.every((term) => item.haystack.includes(term)));
}
