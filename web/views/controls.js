// All of our controls in one filtered table. Selecting a row opens its detail over the table.
import { OURS, parseQuery, search } from "../data.js";
import { detailOf } from "../detail.js";
import { debounce, el, highlight } from "../dom.js";

const HEADINGS = ["ID", "Domain", "Area", "Control"];
// The areas are the CSF functions, listed in CSF order.
const AREAS = ["Govern", "Identify", "Protect", "Detect", "Respond", "Recover"];

function mount(container, data, params, saveParams) {
  const controls = data.frameworks.find((item) => item.ref === OURS)?.requirements ?? [];
  if (!controls.length) {
    container.append(el("p", { class: "notice" }, "No controls yet. Add them to controls.json, then reload."));
    return;
  }

  const choice = (id, all, values) =>
    el("select", { id }, el("option", { value: "" }, all), values.map((value) => el("option", { value }, value)));
  const domains = [...new Set(controls.map((item) => item.domain))];
  const areas = AREAS.filter((area) => controls.some((item) => item.function === area));
  const domain = choice("domain", "All domains", domains);
  const area = choice("area", "All areas", areas);
  const query = el("input", { id: "query", type: "search", placeholder: 'Words or "a phrase"' });
  // A value the list does not have falls back to "all".
  domain.value = domains.includes(params.domain) ? params.domain : "";
  area.value = areas.includes(params.area) ? params.area : "";
  query.value = params.q ?? "";

  let selected = null;
  const save = () => saveParams({ q: query.value, domain: domain.value, area: area.value, id: selected });

  const body = el("div", { class: "dialog-body" });
  const close = el("button", { type: "button", class: "close", onclick: () => dialog.close() }, "Close");
  const dialog = el("dialog", { class: "dialog", "aria-label": "Control detail" }, close, body);
  dialog.addEventListener("close", () => {
    selected = null;
    save();
  });
  // A click that lands on the dialog itself, not its content, is on the backdrop.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  function open(item) {
    body.replaceChildren(...detailOf(data, item, parseQuery(query.value)));
    dialog.showModal();
    body.scrollTop = 0;
    selected = item.id;
    save();
  }

  const count = el("p", { class: "count", "aria-live": "polite" });
  const rows = el("tbody");

  function row(item, terms) {
    return el(
      "tr",
      { onclick: () => open(item) },
      // The button makes the row reachable from the keyboard; its click reaches the row.
      el("td", {}, el("button", { type: "button", class: "id" }, highlight(item.id, terms))),
      el("td", {}, highlight(item.domain, terms)),
      el("td", {}, el("span", { class: "pill", "data-area": item.function }, highlight(item.function, terms))),
      el("td", {}, highlight(item.title, terms)),
    );
  }

  function refresh() {
    const terms = parseQuery(query.value);
    const chosen = controls.filter(
      (item) => (!domain.value || item.domain === domain.value) && (!area.value || item.function === area.value),
    );
    const found = search(chosen, terms);
    count.textContent =
      found.length === controls.length ? `${controls.length} controls` : `${found.length} of ${controls.length} controls`;
    rows.replaceChildren(...found.map((item) => row(item, terms)));
    save();
  }

  domain.addEventListener("change", refresh);
  area.addEventListener("change", refresh);
  query.addEventListener("input", debounce(refresh));

  container.append(
    el(
      "div",
      { class: "filters" },
      el("label", { for: "domain" }, "Domain", domain),
      el("label", { for: "area" }, "Area", area),
      el("label", { for: "query", class: "grow" }, "Search", query),
    ),
    count,
    el(
      "div",
      { class: "table-scroll" },
      el(
        "table",
        { class: "controls" },
        el("thead", {}, el("tr", {}, HEADINGS.map((heading) => el("th", { scope: "col" }, heading)))),
        rows,
      ),
    ),
    dialog,
  );

  const linked = controls.find((item) => item.id === params.id);
  refresh();
  if (linked) open(linked);
}

export default { id: "controls", label: "Controls", mount };
