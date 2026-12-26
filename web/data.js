// Loads controls.json and, on a local copy, framework.json, and searches the requirements.

import { linkUp, supportList } from "./graph.js";

// The data sits one level up in the repository, and beside index.html on the built site.
const ROOT = new URL(document.documentElement.dataset.root ?? "../", document.baseURI);

/** The address of a data file or download. */
export const dataUrl = (name) => new URL(name, ROOT).href;

/** The name our own controls go by, alongside the publishers' frameworks. */
export const OURS = "Our controls";

export async function loadData() {
  const { controls, parameters } = await loadControls();
  const local = await loadFrameworks();
  // With framework.json there is wording to read, and requirements with no control to find.
  const full = Boolean(local);
  const framework = local ?? referenced(controls);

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

  return { frameworks, requirements, byKey, links, parameters, full };
}

async function loadControls() {
  const response = await fetch(dataUrl("controls.json"), { cache: "no-store" });
  if (!response.ok) throw new Error(`controls.json: HTTP ${response.status}`);
  return response.json();
}

/** The frameworks with their wording, where this copy has framework.json. */
async function loadFrameworks() {
  const name = document.documentElement.dataset.frameworks;
  if (!name) return null;
  const response = await fetch(dataUrl(name), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const { framework } = await response.json();
  return Object.fromEntries(
    Object.entries(framework).map(([ref, { meta, domains }]) => [ref, { meta, requirements: flatten(domains) }]),
  );
}

/** The requirements as one list, each with the name of the domain it sits under. */
function flatten(domains) {
  return Object.values(domains).flatMap((domain) =>
    Object.values(domain.controls).flatMap((control) =>
      Object.entries(control.requirements).map(([id, { title, text = "" }]) => ({
        id,
        domain: domain.title,
        title,
        text,
      })),
    ),
  );
}

/** Without framework.json: the requirements our controls support, by reference. */
function referenced(controls) {
  const ids = new Map();
  for (const control of controls) {
    for (const [ref, id] of supportList(control)) {
      if (!ids.has(ref)) ids.set(ref, new Set());
      ids.get(ref).add(id);
    }
  }
  const order = new Intl.Collator(undefined, { numeric: true }).compare;
  return Object.fromEntries(
    [...ids.keys()].sort(order).map((ref) => [
      ref,
      {
        meta: { title: "Requirements our controls support" },
        requirements: [...ids.get(ref)].sort(order).map((id) => ({ id, domain: "", title: "", text: "" })),
      },
    ]),
  );
}

/** Where a link to a control or requirement leads. */
export function itemHref(data, item) {
  if (item.ref === OURS) return `#/controls?${new URLSearchParams({ id: item.id })}`;
  if (data.full) return `#/framework?${new URLSearchParams({ ref: item.ref, id: item.id })}`;
  return `#/controls?${new URLSearchParams({ framework: item.ref, q: item.id })}`;
}

/** Split a query into words; text in double quotes stays together as a phrase. */
export function parseQuery(query) {
  return [...query.toLowerCase().matchAll(/"([^"]+)"|([^\s"]+)/g)].map((match) => match[1] ?? match[2]);
}

/** Return the requirements that contain every term. */
export function search(requirements, terms) {
  return requirements.filter((item) => terms.every((term) => item.haystack.includes(term)));
}
