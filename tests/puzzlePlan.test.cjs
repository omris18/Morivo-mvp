// The family puzzle's 8 pieces spread over the trip (functions/puzzlePlan.js).
const assert = require("assert");
const { assignPuzzlePieces } = require("../functions/puzzlePlan");

const trip = (days, perDay) => {
  const flow = [];
  for (let d = 1; d <= days; d++) for (let j = 0; j < perDay; j++) flow.push({ id: `d${d}m${j}`, title: j === 0 ? `Day ${d}: start` : `Stop ${j}`, type: "photo" });
  return flow;
};
const pieces = flow => flow.filter(m => m.puzzlePiece).map(m => ({ id: m.id, piece: m.puzzlePiece }));
const dayOfId = id => Number(id.match(/^d(\d+)/)[1]);

// Short trip (3 days, 4 missions a day): piece 1 is the first mission, piece 8 the last one,
// every piece on a different mission, in trip order.
let out = pieces(assignPuzzlePieces(trip(3, 4)));
assert.strictEqual(out.length, 8);
assert.deepStrictEqual(out.map(p => p.piece), [1, 2, 3, 4, 5, 6, 7, 8]);
assert.strictEqual(out[0].id, "d1m0");
assert.strictEqual(out[7].id, "d3m3");
assert.strictEqual(new Set(out.map(p => p.id)).size, 8);

// Long trip (25 days, 2 missions a day): never two pieces on one day, and no gap longer than
// 4 days between pieces.
out = pieces(assignPuzzlePieces(trip(25, 2)));
const days = out.map(p => dayOfId(p.id));
assert.strictEqual(days[0], 1); assert.strictEqual(days[7], 25);
assert.strictEqual(new Set(days).size, 8, `days ${days}`);
for (let i = 1; i < 8; i++) assert.ok(days[i] - days[i - 1] <= 4, `gap ${days}`);

// 10 days: spread, first on day 1, last on day 10.
out = pieces(assignPuzzlePieces(trip(10, 3)));
assert.deepStrictEqual([dayOfId(out[0].id), dayOfId(out[7].id)], [1, 10]);

// No day numbers (a single-day outing): evenly over the missions, first and last included.
const outing = Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, title: `Stop ${i}` }));
out = pieces(assignPuzzlePieces(outing));
assert.strictEqual(out[0].id, "m0"); assert.strictEqual(out[7].id, "m11");

// Polls the organizer settles never carry a piece; old pieces are replaced, not kept.
const withPolls = [{ id: "poll", isLocationPoll: true, organizerDecides: true, title: "Day 1: where to stay?" }, ...trip(4, 3).map(m => ({ ...m, puzzlePiece: 99 }))];
out = pieces(assignPuzzlePieces(withPolls));
assert.ok(!out.some(p => p.id === "poll"));
assert.ok(out.every(p => p.piece >= 1 && p.piece <= 8));
assert.strictEqual(out.length, 8);

// Fewer missions than pieces: no fixed pieces (the puzzle opens with overall progress).
assert.strictEqual(pieces(assignPuzzlePieces(trip(2, 2).map(m => ({ ...m, puzzlePiece: 3 })))).length, 0);
console.log("puzzlePlan: pieces spread by day, first on day one, last on the final day");
