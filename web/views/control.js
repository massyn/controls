// One control: its wording beside a map of the requirements it supports, on a single screen.
import { itemHref, OURS } from "../data.js";
import { el } from "../dom.js";
import { drawGraph } from "../draw.js";
import { describeValues, neighbourhood } from "../graph.js";

const COLOURS = 8;

/**
 * Show `control` in the container. `address(params)` gives the URL of this screen with
 * those parameters changed, and keeps the table's filters for the way back.
 */
export function showControl(container, data, control, params, address) {
  const controls = data.frameworks.find((item) => item.ref === OURS).requirements;
  const hidden = new Set(params.hide?.split(",").filter(Boolean) ?? []);
  const colourOf = (ref) => `var(--c${data.frameworks.findIndex((item) => item.ref === ref) % COLOURS})`;

  const picker = el(
    "select",
    { id: "control" },
    [...new Set(controls.map((item) => item.domain))].map((domain) =>
      el(
        "optgroup",
        { label: domain },
        controls
          .filter((item) => item.domain === domain)
          .map((item) => el("option", { value: item.id }, `${item.id} ${item.title}`)),
      ),
    ),
  );
  picker.value = control.id;
  picker.addEventListener("change", () => {
    location.hash = address({ id: picker.value });
  });

  // Only the frameworks this control supports are worth a checkbox.
  const linked = [...(data.links.get(control.key)?.keys() ?? [])].map((key) => data.byKey.get(key).ref);
  const toggles = data.frameworks
    .filter(({ ref }) => linked.includes(ref))
    .map(({ ref }) => {
      const box = el("input", { type: "checkbox", value: ref });
      box.checked = !hidden.has(ref);
      box.addEventListener("change", () => {
        if (box.checked) hidden.delete(ref);
        else hidden.add(ref);
        location.hash = address({ id: control.id, hide: [...hidden].join(",") });
      });
      const swatch = el("span", { class: "swatch", style: `background: ${colourOf(ref)}` });
      return el("label", {}, box, swatch, ref);
    });

  const detail = el("article", { class: "detail" });
  const describe = (item) => {
    const values = item === control ? "" : describeValues(data.links.get(control.key).get(item.key).values);
    detail.replaceChildren(
      el("p", { class: "tag" }, item.ref),
      el("h2", {}, item.id),
      item.title ? el("h3", {}, item.title) : "",
      item.domain ? el("p", { class: "domain" }, [item.domain, item.function].filter(Boolean).join(" · ")) : "",
      values ? el("p", { class: "how" }, `${control.id} supports this with ${values}.`) : "",
      item.text ? el("p", { class: "text" }, item.text) : "",
      item.measure ? el("p", { class: "how" }, `Measure: ${item.measure}`) : "",
    );
  };

  const graph = neighbourhood(data, control.key, hidden);
  const drawing = drawGraph(graph, {
    headings: ["Control", "Requirements it supports"],
    colourOf,
    onFollow: (item) => {
      if (item.key !== control.key) location.hash = itemHref(data, item);
    },
    // Without wording there is nothing to preview, so the control stays on show.
    onPreview: (item) => {
      if (data.full) describe(item ?? control);
    },
  });
  describe(control);

  container.append(
    el(
      "div",
      { class: "filters" },
      el("a", { class: "back", href: address({ id: "", hide: "" }) }, "← All controls"),
      el("label", { for: "control", class: "grow" }, "Control", picker),
      toggles.length ? el("fieldset", {}, el("legend", {}, "Show frameworks"), toggles) : "",
    ),
    graph.direct.length ? "" : el("p", { class: "notice" }, "Nothing is linked to this in the frameworks shown."),
    el("div", { class: "map" }, detail, el("div", { class: "canvas" }, drawing)),
  );
}
