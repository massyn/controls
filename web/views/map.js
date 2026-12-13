// Follow our controls to the requirements they support, and back, on a graph.
import { mapHref, OURS } from "../data.js";
import { el } from "../dom.js";
import { drawGraph } from "../draw.js";
import { describeValues, neighbourhood } from "../graph.js";

const COLOURS = 8;

function mount(container, data, params) {
  if (!data.links.size) {
    container.append(el("p", { class: "notice" }, "Nothing is linked yet. Add what each control supports to controls.json, then reload."));
    return;
  }

  // Without a requirement in the address, start at our first linked control.
  const first = data.requirements.find((item) => item.links);
  const focus = data.byKey.get(`${params.ref}|${params.id}`) ?? first;
  const hidden = new Set(params.hide?.split(",") ?? []);
  const colourOf = (ref) =>
    `var(--c${data.frameworks.findIndex((item) => item.ref === ref) % COLOURS})`;

  const go = (item, hide = [...hidden].join(",")) => {
    location.hash = mapHref(item, hide);
  };

  // Jump to any control or requirement that has links.
  const picker = el("select", { id: "framework" });
  const wanted = el("input", { id: "requirement", list: "mapped", placeholder: "Type an id" });
  const choices = el("datalist", { id: "mapped" });
  const mappedIn = (ref) => data.requirements.filter((item) => item.ref === ref && item.links);
  const offer = () => {
    choices.replaceChildren(
      ...mappedIn(picker.value).map((item) => el("option", { value: item.id }, item.title)),
    );
  };
  picker.append(
    ...data.frameworks
      .filter(({ ref }) => mappedIn(ref).length)
      .map(({ ref }) => el("option", { value: ref }, ref)),
  );
  picker.value = focus.ref;
  picker.addEventListener("change", () => {
    wanted.value = "";
    offer();
  });
  wanted.addEventListener("change", () => {
    const id = wanted.value.trim().toLowerCase();
    const found = mappedIn(picker.value).find((item) => item.id.toLowerCase() === id);
    if (found) go(found);
  });
  offer();

  const toggles = data.frameworks.map(({ ref }) => {
    const box = el("input", { type: "checkbox", value: ref });
    box.checked = !hidden.has(ref);
    box.addEventListener("change", () => {
      if (box.checked) hidden.delete(ref);
      else hidden.add(ref);
      go(focus);
    });
    const swatch = el("span", { class: "swatch", style: `background: ${colourOf(ref)}` });
    return el("label", {}, box, swatch, ref);
  });

  const detail = el("article", { class: "detail" });
  const describe = (item) => {
    const link = data.links.get(focus.key)?.get(item.key);
    let how = "";
    if (link) {
      const [control, requirement] = focus.ref === OURS ? [focus, item] : [item, focus];
      const values = describeValues(link.values);
      how = `${control.id} supports ${requirement.ref} ${requirement.id}${values ? `, with ${values}` : ""}.`;
    } else if (item.via) {
      how = `Shares ${item.via.map((control) => control.id).join(", ")} with ${focus.id}.`;
    }
    detail.replaceChildren(
      el("p", { class: "tag" }, item.ref),
      el("h2", {}, item.id),
      item.title ? el("h3", {}, item.title) : "",
      item.domain ? el("p", { class: "domain" }, [item.domain, item.function].filter(Boolean).join(" · ")) : "",
      how ? el("p", { class: "how" }, how) : "",
      item.text ? el("p", { class: "text" }, item.text) : "",
      item.measure ? el("p", { class: "how" }, `Measure: ${item.measure}`) : "",
    );
  };

  const graph = neighbourhood(data, focus.key, hidden);
  const headings =
    focus.ref === OURS
      ? ["Selected control", "Requirements it supports", "Further"]
      : ["Selected requirement", "Our controls", "Also supported by them"];
  const drawing = drawGraph(graph, {
    headings,
    colourOf,
    onFollow: (item) => go(item),
    onPreview: (item) => describe(item ?? focus),
  });
  describe(focus);

  container.append(
    el(
      "div",
      { class: "filters" },
      el("label", { for: "framework" }, "Framework", picker),
      el("label", { for: "requirement" }, "Requirement", wanted, choices),
      el("fieldset", {}, el("legend", {}, "Show frameworks"), toggles),
    ),
    el(
      "p",
      { class: "about" },
      "Click a node to follow it; use Back to return. A solid line is a link in controls.json. " +
        "A dashed line passes through something you have hidden.",
    ),
    graph.direct.length || graph.indirect.length
      ? ""
      : el("p", { class: "notice" }, "Nothing is linked to this in the frameworks shown."),
    el("div", { class: "map" }, el("div", { class: "canvas" }, drawing), detail),
  );
}

export default { id: "map", label: "Map", unlisted: true, mount };
