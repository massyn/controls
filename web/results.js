// A list of requirements beside the detail of the selected one. Used by every view.
import { detailOf } from "./detail.js";
import { el, highlight } from "./dom.js";

const PAGE_SIZE = 200;

export function createResults({ data, groupByDomain, onSelect }) {
  const count = el("p", { class: "count", "aria-live": "polite" });
  const list = el("ul", { class: "list" });
  const more = el("button", { type: "button", class: "btn more-rows" }, "Show more");
  const detail = el("div", { class: "pane" });
  const element = el("div", { class: "results" }, el("div", {}, count, list, more), detail);

  let items = [];
  let terms = [];
  let selected = null;
  let shown = 0;

  function row(item) {
    const button = el(
      "button",
      { type: "button", "aria-pressed": item.key === selected, onclick: () => select(item, button) },
      el("span", { class: "line" }, el("span", { class: "id" }, highlight(item.id, terms))),
      el("span", { class: "summary" }, highlight(item.title || item.text, terms)),
    );
    return el("li", {}, button);
  }

  function describe(item) {
    if (!item) {
      detail.replaceChildren(el("article", { class: "detail" }, el("p", { class: "empty" }, "Select a requirement to read it.")));
      return;
    }
    detail.replaceChildren(...detailOf(data, item, terms));
  }

  function select(item, button) {
    selected = item.key;
    for (const other of list.querySelectorAll("button")) other.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    describe(item);
    onSelect(selected);
  }

  // With headings, a domain's title goes above the first of its items.
  function headed(item, index) {
    if (!groupByDomain || !item.domain || item.domain === items[index - 1]?.domain) return [row(item)];
    return [el("li", {}, el("h4", { class: "group" }, item.domain)), row(item)];
  }

  function extend() {
    const page = items.slice(shown, shown + PAGE_SIZE);
    list.append(...page.flatMap((item, offset) => headed(item, shown + offset)));
    shown = Math.min(shown + PAGE_SIZE, items.length);
    more.hidden = shown >= items.length;
  }

  more.addEventListener("click", extend);

  return {
    element,
    show(nextItems, nextTerms, nextSelected, message) {
      [items, terms, selected, shown] = [nextItems, nextTerms, nextSelected, 0];
      count.textContent = message ?? `${items.length.toLocaleString()} requirements`;
      list.replaceChildren();
      extend();
      describe(items.find((item) => item.key === selected));
    },
  };
}
