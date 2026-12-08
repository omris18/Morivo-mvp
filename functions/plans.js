// Free sample vs. paid experience - shared by the Cloud Functions and the web/app client (the
// client imports this file directly, like masterAccess.js and families.js).
//
// A sample is what an organizer can make before paying: the AI writes ONE example mission (the
// opening of the trip), with no hotel suggestions, a single family and no AI drawing - enough to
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

// One-time price per experience, by group size. App Store / Google Play can only sell fixed
// prices, so the per-participant price became size tiers. priceIls values are PLACEHOLDERS until
// the real prices are decided - the store products (productId) must be created with the same
// prices in App Store Connect and Play Console.
const TIERS = [
  { id: "small", maxParticipants: 6, priceIls: 49, productId: "com.morivo.app.experience.small" },
  { id: "medium", maxParticipants: 15, priceIls: 99, productId: "com.morivo.app.experience.medium" },
  { id: "large", maxParticipants: 30, priceIls: 179, productId: "com.morivo.app.experience.large" },
  { id: "xl", maxParticipants: 60, priceIls: 299, productId: "com.morivo.app.experience.xl" },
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

module.exports = { SAMPLE_MISSION_LIMIT, MAX_TRIP_DAYS, MAX_PARTICIPANTS, TIERS, participantsOf, tierFor, isLockedSample, sampleFlow, samplePlan };
