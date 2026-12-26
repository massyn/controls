// Menu and routing. The URL is #/<view id>?<params>, so every screen can be linked to.
import { itemHref, loadData } from "./data.js";
import { debounce, el } from "./dom.js";
import aboutView from "./views/about.js";
import controlsView from "./views/controls.js";
import frameworkView from "./views/framework.js";

// To add a screen (reports, say): write a module in views/ and list it here.
// A view is { id, label, mount(container, data, params, saveParams) }, and may set
// `localOnly` (needs framework.json).
const VIEWS = [controlsView, frameworkView, aboutView];

const menu = document.getElementById("menu");
const container = document.getElementById("view");
const searchBox = document.getElementById("q");

// Where the list was scrolled to, so that coming back from a control lands there.
let listScroll = 0;
let onList = false;

const paramsOf = (query) => Object.fromEntries(new URLSearchParams(query));

function route(data) {
  const [path, query] = location.hash.replace(/^#\/?/, "").split("?");
  const usable = VIEWS.filter((candidate) => data.full || !candidate.localOnly);
  const params = paramsOf(query);

  // Old links: to the Map screen, or to a framework where there is no Framework screen.
  if (path === "map" || (path === "framework" && !data.full)) {
    const { ref = "", id } = params;
    location.replace(id ? itemHref(data, { ref, id }) : `#/controls?${new URLSearchParams({ framework: ref })}`);
    return;
  }
  const view = usable.find((candidate) => candidate.id === path) ?? usable[0];

  menu.replaceChildren(
    ...usable.map((item) =>
      el("a", { href: `#/${item.id}`, "aria-current": item === view ? "page" : null }, item.label),
    ),
  );

  // Records the screen's state in the URL without remounting the view.
  const saveParams = (params) => {
    const kept = Object.entries(params).filter(([, value]) => value);
    const search = new URLSearchParams(kept).toString();
    history.replaceState(null, "", `#/${view.id}${search ? `?${search}` : ""}`);
  };

  // The search in the top bar is for our controls; the Framework screen has its own.
  searchBox.parentElement.hidden = view.id === "framework";
  if (document.activeElement !== searchBox) searchBox.value = params.id ? "" : (params.q ?? "");
  onList = view === controlsView && !params.id;

  container.replaceChildren();
  view.mount(container, data, params, saveParams);
}

function search(data) {
  const params = paramsOf(location.hash.split("?")[1]);
  delete params.id;
  delete params.only;
  params.q = searchBox.value;
  const kept = Object.entries(params).filter(([, value]) => value);
  history.replaceState(null, "", `#/controls?${new URLSearchParams(kept)}`);
  route(data);
  window.scrollTo(0, 0);
}

try {
  const data = await loadData();
  window.addEventListener("hashchange", () => {
    const wasList = onList;
    if (wasList) listScroll = window.scrollY;
    route(data);
    window.scrollTo(0, onList && !wasList ? listScroll : 0);
  });
  searchBox.addEventListener("input", debounce(() => search(data)));
  route(data);
} catch (error) {
  console.error(error);
  container.replaceChildren(
    el(
      "p",
      { class: "note" },
      `Could not load the data (${error.message}).`,
    ),
  );
}
