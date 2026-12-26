// One control: its statement and measure beside the requirements it supports, by framework.
import { itemHref, parseQuery } from "../data.js";
import { el } from "../dom.js";
import { address, collate, filtered, isUnder, plural, statement, total } from "../shared.js";

function duration(value) {
  const match = /^(\d+)([hdwm])$/.exec(value);
  if (!match) return value;
  const unit = { h: "hour", d: "day", w: "week", m: "month" }[match[2]];
  return plural(Number(match[1]), unit);
}

export function showControl(container, data, controls, control, params) {
  const terms = parseQuery(params.q ?? "");
  const domains = [...new Set(controls.map((c) => c.domain))];
  // Step through the filtered list where this control is in it, otherwise through them all.
  let list = filtered(controls, params);
  if (!list.includes(control)) list = controls;
  const at = list.indexOf(control);
  const to = (c) => address({ ...params, id: c.id });
  const step = (offset, label) => {
    const next = list[at + offset];
    return next ? el("a", { class: "btn step", href: to(next), title: `${next.id} ${next.title}` }, label) : null;
  };

  const picker = el("select", { id: "picker", "aria-label": "Jump to control", onchange: () => { location.hash = to(controls.find((c) => c.id === picker.value)); } },
    domains.map((d) => el("optgroup", { label: d }, controls.filter((c) => c.domain === d).map((c) => el("option", { value: c.id }, `${c.id} ${c.title}`)))));
  picker.value = control.id;

  const names = Object.keys(control.supports).sort(collate);

  // A local copy with framework.json links to the requirement's wording; the site, to the
  // controls that support it.
  const refLink = (ref, id) => {
    const wording = data.byKey.get(`${ref}|${id}`);
    return el("a", {
      class: terms.some((t) => isUnder(id, t)) ? "ref hit" : "ref",
      href: itemHref(data, { ref, id }),
      title: (data.full && wording?.title) || `Controls that support ${ref} ${id}`,
    }, id);
  };

  // The values a requirement gives the control's blanks, where it gives any.
  const filled = (values) => {
    const parts = Object.entries(values).map(([blank, v]) => `${blank}: ${[v].flat().map(duration).join(", ")}`);
    return parts.length ? el("span", { class: "values" }, parts.join(" · ")) : null;
  };

  const group = (ref) =>
    el(
      "section",
      { class: "fw" },
      el("h3", {}, ref),
      el(
        "ul",
        {},
        Object.entries(control.supports[ref])
          .sort(([x], [y]) => collate(x, y))
          .map(([id, values]) => el("li", {}, refLink(ref, id), filled(values))),
      ),
    );

  container.replaceChildren(
    el("div", { class: "pager" },
      el("a", { class: "btn", href: address({ ...params, id: "" }) }, "← All controls"),
      picker,
      step(-1, "‹ Previous"),
      step(1, "Next ›"),
      el("span", { class: "where" }, `${at + 1} of ${list.length}`)),
    el("div", { class: "one" },
      el("article", { class: "control card" },
        el("span", { class: "code" }, control.id),
        el("h1", {}, control.title),
        el("p", { class: "says" }, statement(control.text)),
        el("div", { class: "measure" }, el("p", { class: "label" }, "Measure"), el("p", {}, statement(control.measure))),
        el("dl", { class: "facts" },
          el("div", {}, el("dt", { class: "label" }, "Domain"), el("dd", {}, control.domain)),
          el("div", {}, el("dt", { class: "label" }, "Area"), el("dd", {}, control.function)))),
      el("section", { class: "supports", "aria-label": "What it supports" },
        el("h2", {}, names.length ? `Supports ${plural(total(control), "requirement")} in ${plural(names.length, "framework")}` : "What it supports"),
        names.length ? el("div", { class: "frameworks card" }, names.map(group)) : el("div", { class: "empty card" }, "This control supports nothing yet."))));
}
