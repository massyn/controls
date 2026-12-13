// Draws a neighbourhood as columns of nodes joined by curves.
import { svg } from "./dom.js";

const WIDTH = 250;
const HEIGHT = 44;
const GAP = 8;
const SPACE = 110;
const TOP = 28;

const order = new Intl.Collator(undefined, { numeric: true }).compare;

const clip = (text, length) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

export function drawGraph({ focus, direct, indirect, edges }, { headings, colourOf, onFollow, onPreview }) {
  const sorted = (items) => [...items].sort((a, b) => order(a.ref, b.ref) || order(a.id, b.id));
  const columns = [
    [headings[0], [focus]],
    [headings[1], sorted(direct)],
    [headings[2], sorted(indirect)],
  ].filter(([, items]) => items.length);

  const at = new Map();
  columns.forEach(([, items], column) => {
    items.forEach((item, row) => {
      at.set(item.key, { x: column * (WIDTH + SPACE) + 1, y: TOP + row * (HEIGHT + GAP) });
    });
  });

  const lines = edges.map(([from, to, inferred]) => {
    const [a, b] = [at.get(from), at.get(to)];
    const [x1, y1, x2, y2] = [a.x + WIDTH, a.y + HEIGHT / 2, b.x, b.y + HEIGHT / 2];
    const bend = (x2 - x1) / 2;
    const line = svg("path", {
      class: inferred ? "edge inferred" : "edge",
      d: `M${x1},${y1} C${x1 + bend},${y1} ${x2 - bend},${y2} ${x2},${y2}`,
    });
    return { from, to, line };
  });

  // Light up the lines that touch one node.
  const trace = (key) => {
    for (const { from, to, line } of lines) {
      line.classList.toggle("lit", from === key || to === key);
    }
  };

  const node = (item) => {
    const { x, y } = at.get(item.key);
    const enter = () => {
      trace(item.key);
      onPreview(item);
    };
    const leave = () => {
      trace(null);
      onPreview(null);
    };
    const label = item.title || item.text;
    // With nothing to go under it, the reference sits in the middle of the node.
    const line = label ? 18 : HEIGHT / 2 + 4;
    return svg(
      "g",
      {
        class: item.key === focus.key ? "node focus" : "node",
        transform: `translate(${x},${y})`,
        tabindex: 0,
        role: "button",
        "aria-label": [item.ref, item.id, item.title].filter(Boolean).join(" "),
        "data-key": item.key,
        onclick: () => onFollow(item),
        onkeydown: (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onFollow(item);
          }
        },
        onpointerenter: enter,
        onpointerleave: leave,
        onfocus: enter,
        onblur: leave,
      },
      svg("rect", { class: "box", width: WIDTH, height: HEIGHT, rx: 6 }),
      svg("rect", { width: 5, height: HEIGHT, rx: 2, fill: colourOf(item.ref) }),
      svg("text", { class: "id", x: 14, y: line }, item.id),
      svg("text", { class: "ref", x: WIDTH - 8, y: line, "text-anchor": "end" }, item.ref),
      label ? svg("text", { x: 14, y: 35 }, clip(label, 36)) : "",
    );
  };

  const rows = Math.max(...columns.map(([, items]) => items.length));
  const width = columns.length * (WIDTH + SPACE) - SPACE + 2;
  const height = TOP + rows * (HEIGHT + GAP);

  return svg(
    "svg",
    { class: "graph", width, height, viewBox: `0 0 ${width} ${height}` },
    columns.map(([title, items], column) =>
      svg("text", { class: "heading", x: column * (WIDTH + SPACE) + 1, y: 14 }, `${title} (${items.length})`),
    ),
    lines.map(({ line }) => line),
    columns.flatMap(([, items]) => items.map(node)),
  );
}
