// Free sample vs. paid experience (functions/plans.js).
const assert = require("assert");
const plans = require("../functions/plans");

// Tiers by group size, biggest tier for anything above it.
assert.strictEqual(plans.tierFor({ adultsCount: 2, childrenCount: 3 }).id, "small");
assert.strictEqual(plans.tierFor({ people: 6 }).id, "small");
assert.strictEqual(plans.tierFor({ people: 7 }).id, "medium");
assert.strictEqual(plans.tierFor({ adultsCount: 20, childrenCount: 10 }).id, "large");
assert.strictEqual(plans.tierFor({ people: 500 }).id, "xl");
assert.strictEqual(plans.tierFor({}).id, "small");
// Tiers go up in size and price, and every one has a store product.
plans.TIERS.forEach((t, i) => {
  assert.ok(t.productId.startsWith("com.morivo.app."));
  if (i) { assert.ok(t.maxParticipants > plans.TIERS[i - 1].maxParticipants); assert.ok(t.priceIls > plans.TIERS[i - 1].priceIls); }
});

// Locked until the server unlocks it.
assert.strictEqual(plans.isLockedSample({ sample: true }), true);
assert.strictEqual(plans.isLockedSample({ sample: true, unlocked: true }), false);
assert.strictEqual(plans.isLockedSample({}), false);

// A sample keeps only its first missions, never a hotel or attractions poll.
const flow = [
  { id: "h", isLocationPoll: true, organizerDecides: true },
  { id: "a" }, { id: "att", isAttractionsPoll: true }, { id: "b" }, { id: "c" }, { id: "d" },
];
assert.deepStrictEqual(plans.sampleFlow(flow).map(m => m.id), ["a"]); // one example mission, never a poll
assert.strictEqual(plans.sampleFlow(null).length, 0);
assert.strictEqual(plans.samplePlan([1, 2, 3, 4, 5]).length, plans.SAMPLE_MISSION_LIMIT);
// The join limit: what was paid for, fixed at payment time.
assert.strictEqual(plans.participantLimit({}), plans.MAX_PARTICIPANTS);
assert.strictEqual(plans.participantLimit({ paid: true, paidMaxParticipants: 6, adultsCount: 40 }), 6);
assert.strictEqual(plans.participantLimit({ paid: true, people: 10 }), 15);
assert.strictEqual(plans.participantLimit({ paidMaxParticipants: 500 }), plans.MAX_PARTICIPANTS);
assert.strictEqual(plans.seatsTaken({ seatsUsed: 5 }, 3, 1), 4); // removed participants free their place
assert.strictEqual(plans.seatsTaken({}, 4, 0), 4);
// The smallest tier leaves about 40 ILS after Israeli VAT (18%) and the store's 15%.
assert.ok(Math.abs(plans.TIERS[0].priceIls / 1.18 * 0.85 - 40) < 0.5);
// Upgrades cost the difference between the sizes, one product per pair, only to bigger sizes.
assert.equal(plans.UPGRADES.length, 6);
for (const u of plans.UPGRADES) {
  const from = plans.TIERS.find(t => t.id === u.from), to = plans.TIERS.find(t => t.id === u.to);
  assert.ok(to.maxParticipants > from.maxParticipants);
  assert.equal(u.priceIls, Math.round((to.priceIls - from.priceIls) * 100) / 100);
  assert.equal(u.productId, `com.morivo.app.upgrade.${u.from}_${u.to}`);
}
assert.deepEqual(plans.upgradesFrom({ paid: true, paidMaxParticipants: 15 }).map(u => u.to), ["large", "xl"]);
assert.deepEqual(plans.upgradesFrom({ paid: true, paidMaxParticipants: 60 }), []);
assert.deepEqual(plans.upgradesFrom({ paid: false }), []);
console.log("plans: tiers, sample lock, sample trimming, paid places and upgrades for the difference");
