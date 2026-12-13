// Menu and routing. The URL is #/<view id>?<params>, so every screen can be linked to.
import { loadData } from "./data.js";
import { el } from "./dom.js";
import aboutView from "./views/about.js";
import controlsView from "./views/controls.js";
import frameworkView from "./views/framework.js";
import mapView from "./views/map.js";

// To add a screen (reports, say): write a module in views/ and list it here.
// A view is { id, label, mount(container, data, params, saveParams) }.
const VIEWS = [controlsView, frameworkView, mapView, aboutView];

const menu = document.getElementById("menu");
const container = document.getElementById("view");

function route(data) {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  const view = VIEWS.find((candidate) => candidate.id === path) ?? VIEWS[0];

  menu.replaceChildren(
    ...VIEWS.map((item) =>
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
  view.mount(container, data, Object.fromEntries(new URLSearchParams(query)), saveParams);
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
      `Could not load the data (${error.message}). On a local copy, run build_framework.py, then reload.`,
    ),
  );
}
