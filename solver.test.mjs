import test from "node:test";
import assert from "node:assert/strict";
import { solve } from "./solver.mjs";
const demo = [
  [2600, 4],
  [2200, 3],
  [1500, 3],
  [1100, 4],
  [800, 3],
];
test("demo saves one bar", () => {
  const r = solve(6000, 3, demo);
  assert.deepEqual(
    [r.greedy, r.bars.length, r.optimal, r.spacing, r.remaining],
    [6, 5, true, 36, 1664],
  );
});
test("budget exhaustion preserves a feasible upper bound", () => {
  const r = solve(6000, 3, demo, 0);
  assert.deepEqual([r.lower, r.bars.length, r.optimal], [5, 6, false]);
});
test("input bounds", () => {
  for (const rows of [
    [],
    [[11, 1]],
    [[1, 501]],
    [[0, 2]],
    [[1.5, 2]],
    [[3, -1]],
  ])
    assert.throws(() => solve(10, 0, rows));
  assert.equal(solve(10, 1, [[10, 500]]).bars.length, 500);
});
// Independent subset DP: enumerate every possible first bar and solve the complement.
function reference(xs, stock, gap) {
  const dp = [0];
  for (let mask = 1; mask < 1 << xs.length; mask++) {
    dp[mask] = Infinity;
    for (let sub = mask; sub; sub = (sub - 1) & mask) {
      let used = -gap;
      xs.forEach((x, i) => {
        if (sub & (1 << i)) used += x + gap;
      });
      if (used <= stock) dp[mask] = Math.min(dp[mask], 1 + dp[mask ^ sub]);
    }
  }
  return dp.at(-1);
}
test("1000 seeded cases match subset DP and conserve material", () => {
  let seed = 42;
  function random(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed * n) / 2 ** 32);
  }
  for (let trial = 0; trial < 1000; trial++) {
    const stock = 5 + random(30),
      gap = random(5);
    const xs = Array.from({ length: 1 + random(8) }, () => 1 + random(stock));
    const r = solve(
      stock,
      gap,
      xs.map((x) => [x, 1]),
    );
    assert.equal(r.optimal, true);
    assert.equal(r.bars.length, reference(xs, stock, gap));
    assert.deepEqual(r.bars.flat().sort(), xs.sort());
    for (const bar of r.bars)
      assert.ok(
        bar.reduce((s, x) => s + x, 0) + (bar.length - 1) * gap <= stock,
      );
    assert.equal(r.total + r.spacing + r.remaining, r.bars.length * stock);
  }
});
test("large stock and full-size parts", () => {
  assert.equal(
    solve(12312312, 3, [
      [23123, 1],
      [2600, 4],
    ]).bars.length,
    1,
  );
  assert.equal(solve(1e12, 1e12, [[1e12, 500]]).remaining, 0);
  assert.throws(() => solve(1e12 + 1, 0, [[1, 1]]));
});
