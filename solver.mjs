export function solve(stock, gap, rows, budget = 200000) {
  // Even 500 pieces with a full-length gap stay below Number.MAX_SAFE_INTEGER.
  const positive = (n) => Number.isInteger(n) && n > 0 && n <= 1e12;
  if (
    !positive(stock) ||
    !Number.isInteger(gap) ||
    gap < 0 ||
    gap > stock ||
    !Array.isArray(rows) ||
    !rows.length ||
    !Number.isSafeInteger(budget) ||
    budget < 0
  )
    throw Error("invalid");
  const parts = [];
  for (const [length, count] of rows) {
    if (
      !positive(length) ||
      length > stock ||
      !positive(count) ||
      parts.length + count > 500
    )
      throw Error("invalid");
    parts.push(...Array(count).fill(length));
  }
  parts.sort((a, b) => b - a);
  // A virtual trailing gap per bar converts inter-piece spacing to ordinary bin packing.
  const capacity = stock + gap;
  const weights = parts.map((x) => x + gap);
  let lower = Math.max(
    Math.ceil(weights.reduce((a, b) => a + b, 0) / capacity),
    weights.filter((w) => 2 * w > capacity).length,
  );
  const greedy = [],
    free = [];
  for (const [i, w] of weights.entries()) {
    let j = free.findIndex((x) => x >= w);
    if (j === -1) {
      j = free.length;
      free.push(capacity);
      greedy.push([]);
    }
    free[j] -= w;
    greedy[j].push(parts[i]);
  }
  let nodes = 0,
    bars = greedy;
  for (; lower < greedy.length; lower++) {
    const bins = Array.from({ length: lower }, () => []);
    const space = Array(lower).fill(capacity);
    const dead = new Set();
    // All remaining parts are at least as large as the smallest one.
    const slack = lower * capacity - weights.reduce((a, b) => a + b, 0);
    function visit(i) {
      if (i === parts.length) return true;
      if (nodes >= budget) return null;
      nodes++;
      if (space.reduce((s, x) => s + (x < weights.at(-1) ? x : 0), 0) > slack)
        return false;
      const key =
        i +
        ":" +
        space
          .slice()
          .sort((a, b) => a - b)
          .join(",");
      if (dead.has(key)) return false;
      const seen = new Set();
      for (let j = 0; j < lower; j++) {
        const before = space[j];
        if (before < weights[i] || seen.has(before)) continue;
        seen.add(before);
        space[j] -= weights[i];
        bins[j].push(parts[i]);
        const result = visit(i + 1);
        if (result !== false) return result;
        bins[j].pop();
        space[j] = before;
      }
      if (dead.size < 12000) dead.add(key);
      return false;
    }
    const result = visit(0);
    if (result === null) break;
    if (result) {
      bars = bins;
      break;
    }
  }
  const total = parts.reduce((s, x) => s + x, 0),
    spacing = (parts.length - bars.length) * gap;
  return {
    bars,
    lower,
    optimal: lower === bars.length,
    greedy: greedy.length,
    nodes,
    total,
    spacing,
    remaining: stock * bars.length - total - spacing,
  };
}
