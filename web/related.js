// What a requirement or control is linked to, listed under its text.
import { el } from "./dom.js";
import { itemHref, OURS } from "./data.js";
import { describeValues, neighbourhood } from "./graph.js";

const order = new Intl.Collator(undefined, { numeric: true }).compare;

function group(data, title, items, note, open) {
  if (!items.length) return "";
  const rows = [...items]
    .sort((a, b) => order(a.ref, b.ref) || order(a.id, b.id))
    .map((item) =>
      el(
        "li",
        {},
        el("a", { href: itemHref(data, item) }, `${item.ref} ${item.id}`),
        item.title || item.text ? el("p", {}, item.title || item.text) : "",
        note(item) ? el("small", {}, note(item)) : "",
      ),
    );
  return el(
    "details",
    { class: "related", open: open ? "" : null },
    el("summary", {}, `${title} (${items.length})`),
    el("ul", {}, rows),
  );
}

/** Return the nodes listing what a control supports, or what relies on the same controls. */
export function related(data, item) {
  if (!item.links) {
    const message = item.ref === OURS ? "This control supports nothing yet." : "None of our controls support this yet.";
    return [el("div", { class: "related" }, el("p", { class: "empty" }, message))];
  }
  const { direct, indirect } = neighbourhood(data, item.key, new Set());
  const links = data.links.get(item.key);
  const values = (other) => describeValues(links.get(other.key).values);
  const shared = (other) => `both use ${other.via.map((control) => control.id).join(", ")}`;

  if (item.ref === OURS) return [group(data, "Supports", direct, values, true)];
  return [
    group(data, "Our controls", direct, values, true),
    group(data, "Shares a control with", indirect, shared, false),
  ];
}
