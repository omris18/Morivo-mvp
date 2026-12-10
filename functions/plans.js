// Free sample vs. paid experience - shared by the Cloud Functions and the web/app client (the
// client imports this file directly, like masterAccess.js and families.js).
//
// A sample is what an organizer can make before paying: the AI writes ONE example mission (the
// opening of the trip), with no hotel suggestions and no AI drawing - enough to
// see how Morivo works, too little to copy the trip plan from.
// Paying for the experience's tier unlocks it: the server then has the AI write the whole
// experience (completeExperience in index.js) and the organizer continues straight to publishing.
//
// The sample rules switch on together with payments (PAYMENTS_ENABLED in index.js and
// NEXT_PUBLIC_PAYMENTS_LIVE on the client). Before that, anyone can try the sample flow by
// opening the site with ?sample=1 - the unlock is then free (there is nothing to pay with yet).

const SAMPLE_MISSION_LIMIT = 1;
// The longest trip the AI plans in full (long trips are planned in parallel chunks - see
// proposeItinerary in index.js) and the biggest group a price tier covers.
const MAX_TRIP_DAYS = 25;
const MAX_PARTICIPANTS = 60;

// One-time price per experience, by group size, sold only inside the apps (App Store / Google
// Play in-app purchase - the website does not sell). Priced so the smallest tier leaves about
// 40 ILS after Israeli VAT (18%) and the store's 15%: price / 1.18 * 0.85 (store/STORE_GUIDE_HE.md).
// The store products (productId) must be created with the same prices in App Store Connect and
// Play Console. The website's pricing page (app/site/pricing) shows these same TIERS - never type
// prices into the site (tests/sitePricing.test.mjs checks it).
const TIERS = [
  { id: "small", maxParticipants: 6, priceIls: 55.9, productId: "com.morivo.app.experience.small" },
  { id: "medium", maxParticipants: 15, priceIls: 112.9, productId: "com.morivo.app.experience.medium" },
  { id: "large", maxParticipants: 30, priceIls: 204.9, productId: "com.morivo.app.experience.large" },
  { id: "xl", maxParticipants: 60, priceIls: 339.9, productId: "com.morivo.app.experience.xl" },
];

// Family trips keep the headcount as adultsCount/childrenCount, other types as "people".
function participantsOf(exp) {
  const adults = Number(exp?.adultsCount), children = Number(exp?.childrenCount);
  if (Number.isFinite(adults) || Number.isFinite(children)) {
    return Math.max(1, (Number.isFinite(adults) ? adults : 0) + (Number.isFinite(children) ? children : 0));
  }
  const people = Number(exp?.people);
  return Math.max(1, Number.isFinite(people) ? people : 1);
}

// The tier an experience needs; groups above the biggest tier use the biggest tier.
function tierFor(exp) {
  const n = participantsOf(exp);
  return TIERS.find(t => n <= t.maxParticipants) || TIERS[TIERS.length - 1];
}

// How many people may join an experience. A paid experience is capped at the tier it was paid
// for - paidMaxParticipants, written by the server when the payment is confirmed (the in-app
// purchase verification must set it from the product bought), and never by a client
// (firestore.rules) - so raising the headcount after paying does not add places. Unpaid
// experiences (payments off, or master) get the product maximum.
function participantLimit(exp) {
  const paidMax = Number(exp?.paidMaxParticipants);
  if (Number.isFinite(paidMax) && paidMax > 0) return Math.min(Math.floor(paidMax), MAX_PARTICIPANTS);
  if (exp?.paid) return tierFor(exp).maxParticipants;
  return MAX_PARTICIPANTS;
}

// Places taken: the participants in the experience now plus personal invitations the organizer
// created that nobody has used yet. Removing a participant (removeParticipant.js - server only,
// and it erases every trace of them, so they can't keep using the trip) frees their place.
function seatsTaken(exp, joinedNow = 0, openInvites = 0) {
  return joinedNow + openInvites;
}

// Still a sample: made in sample mode and not unlocked yet. `unlocked` is set only by the
// server (firestore.rules refuses it from a client).
function isLockedSample(exp) {
  return !!(exp && exp.sample && !exp.unlocked);
}

// Trims an AI-written mission list to the sample: the first missions only, and never a hotel or
// attractions poll (hotel search is a paid feature).
function sampleFlow(flow) {
  const missions = (Array.isArray(flow) ? flow : []).filter(m => m && !m.isAttractionsPoll && !m.isLocationPoll && !m.isDestinationPoll && !m.organizerDecides);
  return missions.slice(0, SAMPLE_MISSION_LIMIT);
}

// The parts of an approved plan a sample is built from (its first days/parts).
function samplePlan(plan) {
  return (Array.isArray(plan) ? plan : []).slice(0, SAMPLE_MISSION_LIMIT);
}

// Upgrading a paid experience to a bigger size when more people join: the organizer pays only
// the difference between the two sizes. The stores sell fixed prices, so every pair is its own
// consumable product (create them in App Store Connect and Play Console with these ids and prices,
// store/STORE_GUIDE_HE.md). Bought in the apps only, like the sizes themselves.
const round2 = n => Math.round(n * 100) / 100;
const UPGRADES = TIERS.flatMap((from, i) => TIERS.slice(i + 1).map(to => ({
  id: `${from.id}_${to.id}`, from: from.id, to: to.id, maxParticipants: to.maxParticipants,
  priceIls: round2(to.priceIls - from.priceIls), productId: `com.morivo.app.upgrade.${from.id}_${to.id}`,
})));

// The size an experience was paid for (paidMaxParticipants), or null if it isn't paid.
function paidTier(exp) {
  if (!exp?.paid) return null;
  const max = Number(exp.paidMaxParticipants);
  return TIERS.find(t => t.maxParticipants === max) || (Number.isFinite(max) && max > 0 ? null : tierFor(exp));
}
// The bigger sizes a paid experience can move up to, each priced at the difference.
function upgradesFrom(exp) {
  const cur = paidTier(exp);
  return cur ? UPGRADES.filter(u => u.from === cur.id) : [];
}

module.exports = { SAMPLE_MISSION_LIMIT, MAX_TRIP_DAYS, MAX_PARTICIPANTS, TIERS, UPGRADES, participantsOf, tierFor, paidTier, upgradesFrom, participantLimit, seatsTaken, isLockedSample, sampleFlow, samplePlan };
