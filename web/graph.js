// Which requirements each of our controls supports, and what that connects.

/** What a control supports, as [framework, requirement id, values]. */
export function supportList({ supports }) {
  return Object.entries(supports).flatMap(([ref, requirements]) =>
    Object.entries(requirements).map(([id, values]) => [ref, id, values]),
  );
}

/**
 * Return key -> (linked key -> { values }), readable from either end. `values`
 * holds the blanks that the requirement fills in on the control.
 */
export function linkUp(controls, ours, byKey) {
  const links = new Map();
  const add = (a, b, values) => {
    if (!links.has(a)) links.set(a, new Map());
    links.get(a).set(b, { values });
  };
  for (const control of controls) {
    const from = `${ours}|${control.id}`;
    for (const [ref, id, values] of supportList(control)) {
      const to = `${ref}|${id}`;
      // Not in framework.json: check_controls.py says why.
      if (!byKey.has(to)) {
        console.warn("Link skipped, requirement not found:", control.id, to);
        continue;
      }
      add(from, to, values);
      add(to, from, values);
    }
  }
  return links;
}

/** "component: applications, operating systems · timeframe: 1m" */
export function describeValues(values) {
  return Object.entries(values)
    .map(([blank, value]) => `${blank}: ${[value].flat().join(", ")}`)
    .join(" · ");
}

/**
 * Lay out what surrounds one requirement, leaving out the hidden frameworks.
 *
 * direct:   what one of our controls links to the focus.
 * indirect: requirements in other frameworks one step further on. `via` lists
 *           the requirements in between, which may belong to a hidden framework.
 * edges:    [from key, to key, inferred]. An inferred edge stands in for a path
 *           through hidden requirements; the others are in controls.json.
 */
export function neighbourhood({ byKey, links }, key, hidden) {
  const focus = byKey.get(key);
  const linked = links.get(key) ?? new Map();
  const visible = (item) => !hidden.has(item.ref);

  const further = new Map();
  for (const middle of linked.keys()) {
    for (const end of links.get(middle).keys()) {
      const item = byKey.get(end);
      if (end === key || linked.has(end) || item.ref === focus.ref || !visible(item)) continue;
      further.set(end, [...(further.get(end) ?? []), byKey.get(middle)]);
    }
  }

  const direct = [...linked.keys()].map((other) => byKey.get(other)).filter(visible);
  const indirect = [...further].map(([end, via]) => ({ ...byKey.get(end), via }));

  const edges = direct.map((item) => [key, item.key, false]);
  for (const item of indirect) {
    const shown = item.via.filter(visible);
    if (shown.length) edges.push(...shown.map((middle) => [middle.key, item.key, false]));
    else edges.push([key, item.key, true]);
  }
  return { focus, direct, indirect, edges };
}
