// "Also find me a car" (AICreator step 3) - shared by the Cloud Functions and the client.
// The organizer sets what they need (luggage, gearbox, car size, pickup/return dates within the
// trip and where to pick it up); the AI suggests real rental options for that, and each comes
// with a search link that already carries the place and dates, like the hotel links.

const TRANSMISSIONS = ["any", "automatic", "manual"];
const SIZES = ["small", "family", "suv", "van"];
const SIZE_TEXT = { small: "a small, economical car", family: "a family car (mid-size or estate)", suv: "an SUV", van: "a van or minivan with 7+ seats" };

function isDate(v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v); }

// Cleans what the client sent; dates stay inside the trip's dates.
function normalizeCarRequest(car, trip = {}) {
  if (!car || typeof car !== "object") return null;
  const start = isDate(trip.startDate) ? trip.startDate : null, end = isDate(trip.endDate) ? trip.endDate : null;
  let pickupDate = isDate(car.pickupDate) ? car.pickupDate : start;
  let returnDate = isDate(car.returnDate) ? car.returnDate : end;
  if (start && pickupDate && pickupDate < start) pickupDate = start;
  if (end && returnDate && returnDate > end) returnDate = end;
  if (pickupDate && returnDate && returnDate < pickupDate) returnDate = pickupDate;
  return {
    luggage: Math.max(0, Math.min(12, Math.round(Number(car.luggage)) || 0)),
    transmission: TRANSMISSIONS.includes(car.transmission) ? car.transmission : "any",
    size: SIZES.includes(car.size) ? car.size : "family",
    pickupDate, returnDate,
    pickupPlace: String(car.pickupPlace || trip.place || "").trim().slice(0, 120),
  };
}

// A search on Kayak for that place and those dates (opens in the visitor's local Kayak site).
function carSearchUrl(req) {
  const place = String(req?.pickupPlace || "").trim();
  if (!place) return null;
  const parts = ["https://www.kayak.com/cars", encodeURIComponent(place)];
  if (isDate(req.pickupDate)) parts.push(req.pickupDate);
  if (isDate(req.returnDate)) parts.push(req.returnDate);
  return parts.join("/");
}

// The instruction for the AI (asked with search, like hotels and attractions).
function carPrompt(req, { prompt, people } = {}) {
  const needs = [
    SIZE_TEXT[req.size] || SIZE_TEXT.family,
    req.transmission === "any" ? null : `${req.transmission} transmission`,
    req.luggage ? `room for ${req.luggage} large suitcase${req.luggage === 1 ? "" : "s"}` : null,
    people ? `seats for ${people} people` : null,
  ].filter(Boolean).join(", ");
  const when = req.pickupDate && req.returnDate ? ` from ${req.pickupDate} to ${req.returnDate}` : "";
  return `Suggest 2 to 3 realistic car rental options for picking up in "${req.pickupPlace}"${when} for this group: "${prompt || ""}". They need ${needs}. Use search to confirm the rental companies really operate at that place (for example at the airport). For each option give a car category with a typical example model ("Toyota Corolla or similar") and the rental company, plus a 1-2 sentence reason it fits this exact group - practical and specific. Write in the same language as the group description above (detect it automatically). Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape: {"options":[{"name":"category - example model","company":"rental company","why":"1-2 sentence reason"}]}`;
}

function cleanCarOptions(options, req) {
  const url = carSearchUrl(req);
  return (Array.isArray(options) ? options : []).slice(0, 3).map(o => ({
    name: String(o?.name || "").trim().slice(0, 100),
    company: String(o?.company || "").trim().slice(0, 80),
    why: String(o?.why || "").trim().slice(0, 220),
    ...(url ? { url } : {}),
  })).filter(o => o.name);
}

// The trip's car mission (in the coordination section, like "Where to stay").
function carMission(selected, req, lang) {
  if (!selected?.name || !req) return null;
  const he = lang === "he";
  const t = {
    any: he ? "לא משנה" : "any", automatic: he ? "אוטומטית" : "automatic", manual: he ? "ידנית" : "manual",
    small: he ? "קטן וחסכוני" : "small", family: he ? "משפחתי" : "family", suv: "SUV", van: he ? "ואן, 7 מקומות ומעלה" : "van, 7+ seats",
  };
  const lines = [
    `🚗 ${selected.name}${selected.company ? ` · ${selected.company}` : ""}`,
    selected.why || null,
    he ? `איסוף: ${req.pickupPlace}${req.pickupDate ? `, ${req.pickupDate}` : ""}${req.returnDate ? ` · החזרה: ${req.returnDate}` : ""}`
       : `Pick-up: ${req.pickupPlace}${req.pickupDate ? `, ${req.pickupDate}` : ""}${req.returnDate ? ` · Return: ${req.returnDate}` : ""}`,
    he ? `סוג: ${t[req.size]} · תיבת הילוכים: ${t[req.transmission]}${req.luggage ? ` · ${req.luggage} מזוודות` : ""}`
       : `Type: ${t[req.size]} · Gearbox: ${t[req.transmission]}${req.luggage ? ` · ${req.luggage} suitcases` : ""}`,
    selected.url || carSearchUrl(req),
  ].filter(Boolean);
  return {
    id: `story-${Date.now()}-car-${Math.random().toString(36).slice(2, 7)}`,
    type: "story",
    title: he ? "הרכב לטיול" : "Your rental car",
    text: lines.join("\n"),
    reward: "", points: 0,
    organizerDecides: true,
    isCar: true,
    destination: req.pickupPlace,
  };
}

module.exports = { normalizeCarRequest, carSearchUrl, carPrompt, cleanCarOptions, carMission, TRANSMISSIONS, SIZES };
