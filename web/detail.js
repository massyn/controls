// Everything about one requirement or control: its wording, then what it is linked to.
import { mapHref, OURS } from "./data.js";
import { el, highlight } from "./dom.js";
import { related } from "./related.js";

export function detailOf(data, item, terms = []) {
  const domain = [item.domain, item.function].filter(Boolean).join(" · ");
  const about = el(
    "article",
    { class: "detail" },
    el("p", { class: "tag" }, item.ref),
    el("h2", {}, highlight(item.id, terms)),
    item.title ? el("h3", {}, highlight(item.title, terms)) : "",
    domain ? el("p", { class: "domain" }, highlight(domain, terms)) : "",
    item.text ? el("p", { class: "text" }, highlight(item.text, terms)) : "",
    item.measure ? el("p", { class: "how" }, "Measure: ", highlight(item.measure, terms)) : "",
    item.links ? el("p", {}, el("a", { href: mapHref(item) }, "View on map")) : "",
    item.ref === OURS
      ? el("p", {}, el("a", { href: `#/controls?${new URLSearchParams({ id: item.id })}` }, "Link to this control"))
      : "",
  );
  // What it is linked to sits in blocks of its own, below the text.
  return [about, ...related(data, item)];
}
