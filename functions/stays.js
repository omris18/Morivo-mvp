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

module.exports = { isHotelMission, staysOf, stayForMission, stayNavUrl, attachStays };
