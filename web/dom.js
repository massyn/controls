// DOM helpers. Text is only ever added as text nodes: framework.json holds third-party wording.

export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined) continue;
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value);
  }
  // A child left out by a condition is null, which append() would print.
  node.append(...children.flat().filter((child) => child !== null && child !== undefined));
  return node;
}

/** Return the text as nodes, with each search term wrapped in <mark>. */
export function highlight(text, terms) {
  if (!terms.length) return [text];
  const escaped = terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(${escaped.join("|")})`, "gi");
  // With one capture group, split() puts the matches at the odd positions.
  return text.split(pattern).map((part, index) => (index % 2 ? el("mark", {}, part) : part));
}

export function debounce(action, wait = 150) {
  let timer;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(action, wait);
  };
}
