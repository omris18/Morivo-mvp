"use client";
// Client side of the free sample / paid experience split - the rules themselves are in
// functions/plans.js, shared with the server.
import plans from "../functions/plans";

export const { SAMPLE_MISSION_LIMIT, MAX_TRIP_DAYS, MAX_PARTICIPANTS, TIERS, UPGRADES, tierFor, paidTier, upgradesFrom, participantLimit, seatsTaken, isLockedSample, participantsOf, sampleFlow } = plans;

// Payments are live once this is "1" (set together with PAYMENTS_ENABLED in functions/index.js).
export const PAYMENTS_LIVE = process.env.NEXT_PUBLIC_PAYMENTS_LIVE === "1";

// ?sample=1 turns on a preview of the paid flow on this device (before payments are live, to
// see and test it); ?sample=0 turns it off again.
const PREVIEW_KEY = "morivo_sample_preview";
export function samplePreviewOn() {
  try {
    const q = new URLSearchParams(window.location.search).get("sample");
    if (q === "1") window.localStorage.setItem(PREVIEW_KEY, "1");
    if (q === "0") {
      window.localStorage.removeItem(PREVIEW_KEY);
      // Also forget sizes "bought" in the preview (components/PlanUpgrade.js).
      Object.keys(window.localStorage).filter(k => k.startsWith("morivo_preview_tier_")).forEach(k => window.localStorage.removeItem(k));
    }
    return window.localStorage.getItem(PREVIEW_KEY) === "1";
  } catch { return false; }
}

// Whether a new experience starts as a free sample. The server makes the same decision on its
// own (sampleRequested in functions/index.js) - this only shapes the screens.
export function startsAsSample(isMaster) {
  return (PAYMENTS_LIVE && !isMaster) || samplePreviewOn();
}

export function formatPrice(tier, lang) {
  try { return new Intl.NumberFormat(lang === "he" ? "he-IL" : lang || "en", { style: "currency", currency: "ILS", minimumFractionDigits: tier.priceIls % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(tier.priceIls); }
  catch { return `₪${tier.priceIls}`; }
}
