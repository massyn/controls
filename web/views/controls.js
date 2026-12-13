// All of our controls in one filtered table. Selecting a row opens its detail over the table.
import { OURS, parseQuery } from "../data.js";
import { detailOf } from "../detail.js";
import { debounce, el, highlight } from "../dom.js";

const HEADINGS = ["ID", "Domain", "Area", "Control"];
// The areas are the CSF functions, listed in CSF order.
const AREAS = ["Govern", "Identify", "Protect", "Detect", "Respond", "Recover"];

const order = new Intl.Collator(undefined, { numeric: true }).compare;

// "7.3" finds 7.3 and 7.3.1, but not 17.3 or 7.30.
const isUnder = (id, term) => id === term || [".", "(", "-"].some((mark) => id.startsWith(term + mark));
const names = (reference, terms) => terms.some((term) => isUnder(reference.id.toLowerCase(), term));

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
  const refs = data.frameworks.map((item) => item.ref).filter((ref) => ref !== OURS);
  const framework = choice("framework", "All frameworks", refs);
  // What each control supports, as the requirements themselves.
  const supported = new Map(
    controls.map((item) => [
      item.key,
      [...(data.links.get(item.key)?.keys() ?? [])]
        .map((key) => data.byKey.get(key))
        .sort((a, b) => order(a.ref, b.ref) || order(a.id, b.id)),
    ]),
  );
  // A value the list does not have falls back to "all".
  domain.value = domains.includes(params.domain) ? params.domain : "";
  area.value = areas.includes(params.area) ? params.area : "";
  framework.value = refs.includes(params.framework) ? params.framework : "";
  query.value = params.q ?? "";

  let selected = null;
  const save = () =>
    saveParams({
      q: query.value,
      framework: framework.value,
      domain: domain.value,
      area: area.value,
      id: selected,
    });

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
  const headings = el("tr");

  // The references to show beside a control: all of the chosen framework's, else those searched for.
  const shownFor = (item, terms) =>
    supported
      .get(item.key)
      .filter((reference) => (framework.value ? reference.ref === framework.value : names(reference, terms)));

  function referenceCell(item, terms) {
    const text = shownFor(item, terms)
      .map((reference) => (framework.value ? reference.id : `${reference.ref} ${reference.id}`))
      .join(", ");
    return el("td", {}, highlight(text, terms));
  }

  function row(item, terms, withReferences) {
    return el(
      "tr",
      { onclick: () => open(item) },
      // The button makes the row reachable from the keyboard; its click reaches the row.
      el("td", {}, el("button", { type: "button", class: "id" }, highlight(item.id, terms))),
      el("td", {}, highlight(item.domain, terms)),
      el("td", {}, el("span", { class: "pill", "data-area": item.function }, highlight(item.function, terms))),
      el("td", {}, highlight(item.title, terms)),
      withReferences ? referenceCell(item, terms) : "",
    );
  }

  function refresh() {
    const terms = parseQuery(query.value);
    const inFramework = (reference) => !framework.value || reference.ref === framework.value;
    const found = controls.filter((item) => {
      const references = supported.get(item.key).filter(inFramework);
      return (
        (!domain.value || item.domain === domain.value) &&
        (!area.value || item.function === area.value) &&
        (!framework.value || references.length) &&
        // Each word is in the control's own wording, or is a reference it supports.
        terms.every((term) => item.haystack.includes(term) || references.some((r) => names(r, [term])))
      );
    });
    const withReferences = Boolean(framework.value) || found.some((item) => shownFor(item, terms).length);
    headings.replaceChildren(
      ...[...HEADINGS, ...(withReferences ? [framework.value || "References"] : [])].map((heading) =>
        el("th", { scope: "col" }, heading),
      ),
    );
    count.textContent =
      found.length === controls.length ? `${controls.length} controls` : `${found.length} of ${controls.length} controls`;
    rows.replaceChildren(...found.map((item) => row(item, terms, withReferences)));
    save();
  }

  framework.addEventListener("change", refresh);
  domain.addEventListener("change", refresh);
  area.addEventListener("change", refresh);
  query.addEventListener("input", debounce(refresh));

  container.append(
    el(
      "div",
      { class: "filters" },
      el("label", { for: "framework" }, "Framework", framework),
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
        el("thead", {}, headings),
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
