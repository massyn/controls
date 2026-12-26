// All of our controls, filtered and grouped by domain. Selecting one opens its own screen.
import { OURS, parseQuery } from "../data.js";
import { el, highlight } from "../dom.js";
import { address, collate, filtered, isUnder, plural, references, statement, total } from "../shared.js";
import { showControl } from "./control.js";

// The areas are the CSF functions, listed in CSF order.
const AREAS = ["Govern", "Identify", "Protect", "Detect", "Respond", "Recover"];

// Whether the filter panel is open on a phone; kept while the filters change.
let filtersOpen = false;

function showList(container, data, controls, params, remount) {
  const select = (name, all, values) => {
    const node = el("select", { id: name, onchange: () => go({ ...params, [name]: node.value }) },
      el("option", { value: "" }, all), values.map((v) => el("option", { value: v }, v)));
    node.value = values.includes(params[name]) ? params[name] : "";
    if (node.value) node.className = "on";
    return el("label", { for: name }, el("span", { class: "label" }, name), node);
  };
  const go = (next) => {
    const focused = document.activeElement?.id;
    history.replaceState(null, "", address(next));
    remount();
    if (focused) document.getElementById(focused)?.focus();
  };
  const terms = parseQuery(params.q ?? "");
  const found = filtered(controls, params);
  const active = ["framework", "domain", "area", "q"].filter((n) => params[n]).length;
  const clear = () => {
    document.getElementById("q").value = "";
    go({});
  };
  const domains = [...new Set(controls.map((c) => c.domain))];
  const frameworks = [...new Set(controls.flatMap((c) => Object.keys(c.supports)))].sort(collate);

  const panel = el("div", { class: `filters card${filtersOpen ? " open" : ""}`, id: "filters" },
    select("framework", "All frameworks", frameworks),
    select("domain", "All domains", domains),
    select("area", "All areas", AREAS.filter((a) => controls.some((c) => c.function === a))),
    active ? el("button", { type: "button", class: "btn clear", onclick: clear }, "Clear filters") : null);

  const toggle = el("button", {
    type: "button", class: "btn toggle", id: "toggle", "aria-expanded": String(filtersOpen), "aria-controls": "filters",
    onclick: () => {
      filtersOpen = !filtersOpen;
      panel.classList.toggle("open", filtersOpen);
      toggle.setAttribute("aria-expanded", String(filtersOpen));
    },
  }, active ? `Filters (${active} on)` : "Filters");

  const row = (c) => {
    const hits = references(c, params.framework)
      .filter((r) => params.framework || terms.some((t) => isUnder(r.id, t)))
      .sort((a, b) => collate(a.ref, b.ref) || collate(a.id, b.id));
    const shown = hits.slice(0, 10);
    return el("li", {}, el("a", { class: "row", href: address({ ...params, id: c.id }) },
      el("span", { class: "code" }, highlight(c.id, terms)),
      el("span", { class: "words" },
        el("span", { class: "title" }, highlight(c.title, terms)),
        el("span", { class: "statement" }, statement(c.text, terms))),
      el("span", { class: "meta" },
        el("span", { class: "area" }, c.function),
        el("span", {}, plural(total(c), "requirement"))),
      shown.length ? el("span", { class: "matches" },
        shown.map((r) => el("span", { class: "match" }, params.framework ? r.id : `${r.ref} ${r.id}`)),
        hits.length > shown.length ? el("span", { class: "match more" }, `and ${hits.length - shown.length} more`) : null) : null));
  };

  const groups = domains.map((domain) => [domain, found.filter((c) => c.domain === domain)])
    .filter(([, items]) => items.length)
    .flatMap(([domain, items]) => [
      el("h2", { class: "domain-head" }, domain, el("span", {}, plural(items.length, "control"))),
      el("ul", { class: "rows card" }, items.map(row)),
    ]);

  container.replaceChildren(
    toggle,
    el("div", { class: "browse" }, panel,
      el("section", { "aria-label": "Controls" },
        el("p", { class: "count", "aria-live": "polite" },
          found.length === controls.length ? `${controls.length} controls` : `${found.length} of ${controls.length} controls`),
        found.length ? groups : el("div", { class: "empty card" },
          el("p", {}, "No control matches these filters."),
          el("button", { type: "button", class: "btn", onclick: clear }, "Clear filters")))));
}

function mount(container, data, params) {
  const controls = data.frameworks.find((item) => item.ref === OURS)?.requirements ?? [];
  if (!controls.length) {
    container.append(el("p", { class: "note" }, "No controls yet. Add them to controls.json, then reload."));
    return;
  }
  const chosen = controls.find((item) => item.id === params.id);
  if (chosen) showControl(container, data, controls, chosen, params);
  else {
    // The address has moved on from `params` once a filter changes, so read it again.
    const remount = () => {
      container.replaceChildren();
      mount(container, data, Object.fromEntries(new URLSearchParams(location.hash.split("?")[1])));
    };
    showList(container, data, controls, params, remount);
  }
}

export default { id: "controls", label: "Controls", mount };
