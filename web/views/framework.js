// Browse one framework: pick it, filter by domain, search within it.
import { parseQuery, search } from "../data.js";
import { debounce, el } from "../dom.js";
import { createResults } from "../results.js";

function mount(container, data, params, saveParams) {
  let framework = data.frameworks.find((item) => item.ref === params.ref) ?? data.frameworks[0];
  let selected = params.id ? `${framework.ref}|${params.id}` : null;

  const picker = el(
    "select",
    { id: "framework" },
    data.frameworks.map((item) => el("option", { value: item.ref }, item.ref)),
  );
  const domain = el("select", { id: "domain" });
  const query = el("input", { id: "query", type: "search", placeholder: "Search this framework" });
  const about = el("p", { class: "about" });

  const save = () =>
    saveParams({
      ref: framework.ref,
      domain: domain.value,
      q: query.value,
      id: selected?.slice(framework.ref.length + 1),
    });

  const results = createResults({
    data,
    groupByDomain: true,
    onSelect: (key) => {
      selected = key;
      save();
    },
  });

  function describeFramework() {
    const { title, publisher, version, year_published: year, licence } = framework.meta;
    about.textContent = [title, publisher, version && `version ${version}`, year, licence]
      .filter(Boolean)
      .join(" · ");
    domain.replaceChildren(
      el("option", { value: "" }, "All domains"),
      ...framework.domains.map((name) => el("option", { value: name }, name)),
    );
  }

  function refresh() {
    const terms = parseQuery(query.value);
    const inDomain = framework.requirements.filter(
      (item) => !domain.value || item.domain === domain.value,
    );
    // Keep each domain together, so that it gets one heading.
    const rank = (item) => framework.domains.indexOf(item.domain);
    const found = search(inDomain, terms).sort((a, b) => rank(a) - rank(b));
    results.show(found, terms, selected);
    save();
  }

  picker.addEventListener("change", () => {
    framework = data.frameworks.find((item) => item.ref === picker.value);
    selected = null;
    describeFramework();
    refresh();
  });
  domain.addEventListener("change", refresh);
  query.addEventListener("input", debounce(refresh));

  picker.value = framework.ref;
  describeFramework();
  domain.value = framework.domains.includes(params.domain) ? params.domain : "";
  query.value = params.q ?? "";

  container.append(
    el(
      "div",
      { class: "filters" },
      el("label", { for: "framework" }, "Framework", picker),
      el("label", { for: "domain" }, "Domain", domain),
      el("label", { for: "query", class: "grow" }, "Search", query),
    ),
    about,
    results.element,
  );
  refresh();
}

export default { id: "framework", label: "Framework", mount };
