// Where the group sleeps, per destination - shared by the Cloud Functions and the web/app client
// (like plans.js). A hotel comes from the trip's hotel missions: the hotel the organizer picked
// while planning (hotel), or the option the organizer chose after a group vote (Runtime writes it
// as hotel too, and locationDecisions keeps the chosen option id). Every mission in a destination
// shows that destination's hotel, and the participant map offers navigation to it.

const norm = s => String(s || "").normalize("NFKC").trim().toLowerCase();

function isHotelMission(m) {
  return !!m && !m.isAttractionsPoll && (m.isHotel === true || m.isLocationPoll === true || /-hotel(-|$)/.test(String(m.id || "")));
}

function decidedOptionName(exp, m) {
  const ids = exp?.locationDecisions?.[m.id];
  const id = Array.isArray(ids) ? ids[0] : null;
  const opt = id ? (m.options || []).find(o => o.id === id) : null;
  return opt?.name || null;
}

// [{destination, name}] - one per hotel mission that has a hotel decided.
function staysOf(exp) {
  const out = [];
  for (const m of exp?.flow || []) {
    if (!isHotelMission(m)) continue;
    const name = String(m.hotel || decidedOptionName(exp, m) || "").trim();
    if (!name) continue;
    const destination = String(m.destination || "").trim();
    const i = out.findIndex(s => norm(s.destination) === norm(destination));
    if (i >= 0) out[i] = { destination, name }; else out.push({ destination, name });
  }
  return out;
}

// The hotel for one mission: its own hotel field (set by the organizer in Studio, or attached
// automatically when the trip was built), else its destination's hotel, else the only hotel of
// the trip.
function stayForMission(exp, m, stays = staysOf(exp)) {
  const own = m?.hotel && !isHotelMission(m) ? { destination: String(m.destination || m.location || ""), name: String(m.hotel) } : null;
  if (own && !m.hotelAuto) return own;
  const byDestination = m?.destination ? stays.find(s => norm(s.destination) === norm(m.destination)) : null;
  if (byDestination) return byDestination;
  return own || (stays.length === 1 ? stays[0] : null);
}

// Opens turn-by-turn directions in Google Maps (the app on a phone, the site elsewhere).
function stayNavUrl(stay) {
  if (!stay?.name) return null;
  const q = [stay.name, stay.destination].filter(Boolean).join(", ");
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}

// When the trip is built: give every mission in a destination that destination's chosen hotel
// (never overriding a hotel already set on the mission).
function attachStays(flow, selectedHotels) {
  const picks = (Array.isArray(selectedHotels) ? selectedHotels : [])
    .filter(s => s?.hotel && !s.hotel.poll && s.hotel.name)
    .map(s => ({ destination: String(s.destination || ""), name: String(s.hotel.name).slice(0, 120) }));
  if (!picks.length) return flow;
  return (flow || []).map(m => {
    if (!m || m.hotel || isHotelMission(m)) return m;
    const pick = m.destination ? picks.find(p => norm(p.destination) === norm(m.destination)) : (picks.length === 1 ? picks[0] : null);
    return pick ? { ...m, hotel: pick.name, hotelAuto: true } : m;
  });
}

// ---- Dates of the stay in each destination -------------------------------------------------
// A trip through several destinations sleeps in each one for part of the trip: the first starts
// on the trip's start date and each next one where the previous ended. The organizer can set the
// nights per destination (experience.destinationNights, edited in Studio); otherwise they follow
// the plan's days in each destination, or are split evenly. Hotel search links use these dates.
const isDate = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
function addDays(iso, n) { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function nightsBetween(a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000); }

function tripDestinations(exp) {
  const listed = (exp?.destinations || []).map(d => String(d || "").trim()).filter(Boolean);
  if (listed.length) return listed;
  const seen = [];
  for (const m of exp?.flow || []) {
    const d = String(m?.destination || "").trim();
    if (d && !m.isCoordination && !seen.some(x => norm(x) === norm(d))) seen.push(d);
  }
  return seen;
}

// Splits `total` nights over the destinations in proportion to `weights` (whole nights, each
// destination at least one when there are enough nights).
function splitNights(total, weights) {
  const k = weights.length, sum = weights.reduce((a, b) => a + b, 0) || k;
  const raw = weights.map(w => (w || (sum === k ? 1 : 0)) * total / sum);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
  if (total >= k) for (let i = 0; i < k; i++) if (out[i] === 0) { const j = out.indexOf(Math.max(...out)); out[j]--; out[i]++; }
  return out;
}

function destinationStays(exp) {
  if (!isDate(exp?.startDate) || !isDate(exp?.endDate)) return [];
  const total = nightsBetween(exp.startDate, exp.endDate);
  const dests = tripDestinations(exp);
  if (total < 1 || !dests.length) return [];
  // Default: the plan's days in each destination (missions carry day + destination).
  const days = dests.map(d => new Set((exp.flow || []).filter(m => norm(m?.destination) === norm(d) && Number.isFinite(Number(m?.day))).map(m => Number(m.day))).size);
  let nights = splitNights(total, days.every(n => n > 0) ? days : dests.map(() => 1));
  // The organizer's own numbers win; whatever they leave over goes to the destinations they didn't set.
  const saved = exp.destinationNights || {};
  const fixed = dests.map(d => { const v = Number(saved[d]); return Number.isFinite(v) && v >= 0 ? Math.round(v) : null; });
  if (fixed.some(v => v !== null)) {
    let used = 0;
    nights = fixed.map(v => { if (v === null) return null; const n = Math.min(v, total - used); used += n; return n; });
    const free = nights.map((v, i) => v === null ? i : -1).filter(i => i >= 0);
    const rest = Math.max(0, total - used);
    if (free.length) { const parts = splitNights(rest, free.map(i => days[i] || 1)); free.forEach((i, j) => { nights[i] = parts[j]; }); }
    else nights[nights.length - 1] += rest;
  }
  const hotels = staysOf(exp);
  let cursor = exp.startDate;
  return dests.map((destination, i) => {
    const checkin = cursor, checkout = addDays(cursor, nights[i]);
    cursor = checkout;
    const hotel = hotels.find(s => norm(s.destination) === norm(destination))?.name || null;
    return { destination, nights: nights[i], checkin, checkout, hotel };
  });
}

// The stay a hotel search link belongs to: the destination it was made for (or tagged with), or
// one whose destination/hotel name appears in the search text.
function stayForSearch(exp, { destination, search } = {}) {
  const list = destinationStays(exp);
  if (list.length < 2) return null;
  if (destination) { const hit = list.find(s => norm(s.destination) === norm(destination)); if (hit) return hit; }
  const q = norm(search);
  if (!q) return null;
  return list.find(s => (s.hotel && q.includes(norm(s.hotel))) || q.includes(norm(s.destination))) || null;
}

module.exports = { isHotelMission, staysOf, stayForMission, stayNavUrl, attachStays, destinationStays, stayForSearch, tripDestinations, nightsBetween };
