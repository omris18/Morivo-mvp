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
    // A comma = the whole trip's combined location (older polls carry it), never one destination.
    if (d && !d.includes(",") && !require("./coordination").isCoordinationMission(m) && !seen.some(x => norm(x) === norm(d))) seen.push(d);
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

// ---- Which trip days belong to each destination --------------------------------------------
// Trip day 1 is the start date. A transfer day belongs to the destination being left (the morning
// there, then the trip on): the first destination runs from day 1 to its checkout day, each later
// one from the day after its check-in to its checkout. Bangkok 21-25 Dec (4 nights) = days 1-5.
function destinationDaySpans(exp) {
  const list = destinationStays(exp);
  return list.map((s, i) => {
    const inDay = nightsBetween(exp.startDate, s.checkin) + 1, outDay = nightsBetween(exp.startDate, s.checkout) + 1;
    return { destination: s.destination, nights: s.nights, firstDay: i === 0 ? inDay : Math.min(inDay + 1, outDay), lastDay: outDay };
  });
}

// The organizer sets one destination's nights: the destinations before it keep theirs, and the
// ones after it share what is left (in proportion to what they had). Returns the full map, so the
// split stays exactly as shown.
function setDestinationNights(exp, destination, nights) {
  const list = destinationStays(exp);
  if (!list.length) return { ...(exp.destinationNights || {}) };
  const total = nightsBetween(exp.startDate, exp.endDate);
  const at = list.findIndex(s => norm(s.destination) === norm(destination));
  if (at < 0) return { ...(exp.destinationNights || {}) };
  const before = list.slice(0, at).reduce((a, s) => a + s.nights, 0);
  const own = Math.max(0, Math.min(Math.round(Number(nights) || 0), total - before));
  const after = list.slice(at + 1);
  const rest = total - before - own;
  const parts = after.length ? splitNights(rest, after.map(s => s.nights || 1)) : [];
  const out = {};
  // With nothing after it, the last destination also takes whatever is left.
  list.forEach((s, i) => { out[s.destination] = i < at ? s.nights : i === at ? own + (after.length ? 0 : rest) : parts[i - at - 1]; });
  return out;
}

const DAY_TITLE_RE = /^(\s*(?:day|יום|tag|giorno|dzie[nń]|nap|ημέρα|วัน)\s*)(\d+)/i;
const DAY_TITLE_JA_RE = /^(\s*)(\d+)(\s*日目)/;
function retitle(title, day) {
  const t = String(title || "");
  if (DAY_TITLE_RE.test(t)) return t.replace(DAY_TITLE_RE, (_, a) => a + day);
  if (DAY_TITLE_JA_RE.test(t)) return t.replace(DAY_TITLE_JA_RE, (_, a, n, b) => a + day + b);
  return t;
}

// Moves each destination's missions onto that destination's own days (destinationDaySpans):
// the order of its days is kept, spread evenly from its first day to its last, and a "Day N"
// at the start of a title follows. Missions then open on the right dates for participants and
// the organizer's route shows the real days. Hotel/attraction choices have no day of their own.
function retimeFlow(exp) {
  const flow = Array.isArray(exp?.flow) ? exp.flow : [];
  const spans = destinationDaySpans(exp);
  if (spans.length < 2) return flow;
  const { isCoordinationMission } = require("./coordination");
  const out = flow.slice();
  for (const sp of spans) {
    const idx = flow.map((m, i) => i).filter(i => {
      const m = flow[i];
      return m && !isCoordinationMission(m) && !isHotelMission(m) && norm(m.destination) === norm(sp.destination) && Number.isFinite(Number(m.day));
    });
    const days = [...new Set(idx.map(i => Number(flow[i].day)))].sort((a, b) => a - b);
    const span = sp.lastDay - sp.firstDay + 1, k = days.length;
    const to = new Map(days.map((d, j) => [d, sp.firstDay + (k > 1 ? Math.round(j * (span - 1) / (k - 1)) : 0)]));
    for (const i of idx) {
      const day = to.get(Number(flow[i].day));
      if (day !== flow[i].day) out[i] = { ...flow[i], day, title: retitle(flow[i].title, day) };
    }
  }
  return out;
}

module.exports = { isHotelMission, staysOf, stayForMission, stayNavUrl, attachStays, destinationStays, stayForSearch, tripDestinations, nightsBetween, destinationDaySpans, setDestinationNights, retimeFlow, retitle };
