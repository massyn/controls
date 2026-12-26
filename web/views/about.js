// What the library is, the test a control has to pass, and the files to take away.
import { dataUrl, OURS } from "../data.js";
import { el } from "../dom.js";

// Each is listed with its full address. JSON opens in the browser; CSV downloads.
const FILES = [
  ["controls.json", "Controls, with their mappings and parameters"],
  ["references.json", "Valid requirement ids for each framework"],
  ["controls.csv", "Controls"],
  ["mappings.csv", "Requirements that each control supports"],
];

const SOURCE = "https://github.com/massyn/controls";

// The same table as in README.md: change both together.
const SCOPE = [
  ["Patching, agent coverage, MFA, backups, logging, TLS", "Policies, diagrams and plans"],
  ["Training completion (HR and training systems)", "Governance, resourcing and risk reviews"],
  ["Incident reporting and review (incident tickets)", "Supplier contracts and due diligence"],
  ["Baselines (asset inventory against the compliance scanner)", "Design reviews, rule reviews, exercises"],
  ["Supplier assurance and posture monitoring (third party risk tools)", ""],
];

const DOCS = [
  ["docs/controls.md", "Writing controls", "how a control is added or changed, and the rules it follows"],
  ["docs/frameworks.md", "Frameworks and the site", "the framework format, the browser and publishing"],
];

function mount(container, data) {
  const count = data.frameworks.find((item) => item.ref === OURS)?.requirements.length ?? 0;
  const parameters = Object.entries(data.parameters).map(([name, allowed]) =>
    el(
      "li",
      {},
      el("code", {}, `{${name}}`),
      `: ${Array.isArray(allowed) ? allowed.join(", ") : "a number then h, d, w or m (hours to months)"}`,
    ),
  );

  container.append(
    el(
      "article",
      { class: "prose card" },
      el("h2", {}, "About this library"),
      el("p", {}, `${count} security controls, each with a measure that can be checked by technical means.`),
      el("h3", {}, "The test for a control"),
      el(
        "p",
        {},
        "The data appears on its own, because a system is doing the work. If someone has to type it into " +
          "a register or spreadsheet so that it can be measured, it is not a control here.",
      ),
      el(
        "table",
        { class: "scope" },
        el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "In"), el("th", { scope: "col" }, "Out"))),
        el("tbody", {}, SCOPE.map((row) => el("tr", {}, row.map((cell) => el("td", {}, cell))))),
      ),
      el(
        "p",
        {},
        "The frameworks are a reference, not the source. A requirement with no control is expected: " +
          "policies, plans and reviews fall outside the test. The mappings are our own judgement, " +
          "and no publisher has endorsed them.",
      ),
      el("h3", {}, "Blanks"),
      el("p", {}, "A control names what you choose for yourself in braces."),
      el("ul", {}, parameters),
      el("h3", {}, "Data files"),
      el("p", {}, "Use the JSON files to load the library into a tool, and the CSV files to open it in a spreadsheet."),
      el(
        "table",
        {},
        el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Contents"), el("th", { scope: "col" }, "Address"))),
        el(
          "tbody",
          {},
          FILES.map(([name, what]) =>
            el(
              "tr",
              {},
              el("td", {}, what),
              el(
                "td",
                {},
                el(
                  "a",
                  { class: "url", href: dataUrl(name), download: name.endsWith(".csv") ? name : null },
                  // Long addresses wrap before the file name.
                  dataUrl(name).slice(0, -name.length),
                  el("wbr"),
                  name,
                ),
              ),
            ),
          ),
        ),
      ),
      el("h3", {}, "Documentation"),
      el(
        "ul",
        {},
        DOCS.map(([path, title, what]) =>
          el("li", {}, el("a", { href: `${SOURCE}/blob/main/${path}` }, title), `: ${what}`),
        ),
      ),
      el("h3", {}, "Licence"),
      el(
        "p",
        {},
        "Our controls are published under the MIT License in the ",
        el("a", { href: SOURCE }, "source repository"),
        ". Each framework belongs to its publisher.",
      ),
    ),
  );
}

export default { id: "about", label: "About", mount };
