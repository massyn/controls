// What the Controls list and the single-control screen share.
import { parseQuery } from "./data.js";
import { el, highlight } from "./dom.js";

export const collate = new Intl.Collator(undefined, { numeric: true }).compare;

// "7.3" finds 7.3 and 7.3.1, but not 17.3 or 7.30.
export const isUnder = (id, term) =>
  id.toLowerCase() === term || [".", "(", "-"].some((mark) => id.toLowerCase().startsWith(term + mark));

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A statement with its {blanks} marked. */
export const statement = (text, terms = []) =>
  text
    .split(/(\{[a-z]+\})/)
    .flatMap((part, i) => (i % 2 ? [el("span", { class: "blank" }, part)] : highlight(part, terms)));

export const references = (control, framework) =>
  Object.entries(control.supports)
    .filter(([ref]) => !framework || ref === framework)
    .flatMap(([ref, requirements]) => Object.keys(requirements).map((id) => ({ ref, id })));

export const total = (control) => references(control).length;

/** The address of the Controls screen; empty parameters are dropped. */
export function address(params) {
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return `#/controls${search ? `?${search}` : ""}`;
}

export function filtered(controls, { q = "", framework = "", domain = "", area = "" }) {
  const terms = parseQuery(q);
  return controls.filter((c) => {
    const refs = references(c, framework);
    const words = [c.id, c.domain, c.function, c.title, c.text, c.measure].join("\n").toLowerCase();
    return (
      (!domain || c.domain === domain) &&
      (!area || c.function === area) &&
      (!framework || refs.length) &&
      terms.every((t) => words.includes(t) || refs.some((r) => isUnder(r.id, t)))
    );
  });
}
