// Menu and routing. The URL is #/<view id>?<params>, so every screen can be linked to.
import { itemHref, loadData } from "./data.js";
import { el } from "./dom.js";
import aboutView from "./views/about.js";
import controlsView from "./views/controls.js";
import frameworkView from "./views/framework.js";
import mapView from "./views/map.js";

// To add a screen (reports, say): write a module in views/ and list it here.
// A view is { id, label, mount(container, data, params, saveParams) }, and may set
// `unlisted` (reached by links, not the menu) or `localOnly` (needs framework.json).
const VIEWS = [controlsView, frameworkView, mapView, aboutView];

const menu = document.getElementById("menu");
const container = document.getElementById("view");

function route(data) {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  const usable = VIEWS.filter((candidate) => data.full || !candidate.localOnly);
  const params = Object.fromEntries(new URLSearchParams(query));

  // An old link to a framework, where there is no Framework screen.
  if (path === "framework" && !data.full) {
    const { ref = "", id } = params;
    location.replace(id ? itemHref(data, { ref, id }) : `#/controls?${new URLSearchParams({ framework: ref })}`);
    return;
  }
  const view = usable.find((candidate) => candidate.id === path) ?? usable[0];

  menu.replaceChildren(
    ...usable
      .filter((item) => !item.unlisted)
      .map((item) =>
        el("a", { href: `#/${item.id}`, "aria-current": item === view ? "page" : null }, item.label),
      ),
  );

  // Records the screen's state in the URL without remounting the view.
  const saveParams = (params) => {
    const kept = Object.entries(params).filter(([, value]) => value);
    const search = new URLSearchParams(kept).toString();
    history.replaceState(null, "", `#/${view.id}${search ? `?${search}` : ""}`);
  };

  container.replaceChildren();
  view.mount(container, data, params, saveParams);
}

try {
  const data = await loadData();
  window.addEventListener("hashchange", () => route(data));
  route(data);
} catch (error) {
  console.error(error);
  container.replaceChildren(
    el(
      "p",
      { class: "notice" },
      `Could not load the data (${error.message}).`,
    ),
  );
}
