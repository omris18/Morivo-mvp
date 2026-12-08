// Spreads the family puzzle's pieces over the trip (shared by the server, which applies it when
// the AI builds an experience, and by Studio's "split automatically" button).
//
// Piece 1 goes on the very first mission and the last piece on the very last one, the rest
// evenly across the trip's DAYS - not its missions - so a long trip doesn't hand out two pieces
// on day one and then nothing for a week. On a short trip several pieces share a day, spread
// across that day's missions. A trip with fewer missions than pieces gets no fixed pieces: the
// puzzle then opens in proportion to progress (lib/familyPuzzle.js unlockedPieces).
const { journeyFlow } = require("./coordination");

const DAY_WORD_RE = /(?:\bday\s*(\d+)|יום\s*(\d+))/i;
function dayOf(m) {
  const explicit = Number(m?.day ?? m?.dayNumber);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const match = String(m?.title || "").match(DAY_WORD_RE);
  return match ? Number(match[1] || match[2]) : null;
}

// Missions a participant really does (not polls the organizer settles).
function eligible(m) {
  return !!m && !m.organizerDecides && !m.isLocationPoll && !m.isAttractionsPoll && !m.isDestinationPoll;
}

function withoutPiece(m) {
  if (!m || !("puzzlePiece" in m)) return m;
  const { puzzlePiece, ...rest } = m;
  return rest;
}

function assignPuzzlePieces(flow, total = 8) {
  const list = Array.isArray(flow) ? flow.map(withoutPiece) : [];
  const journey = new Set(journeyFlow(list));
  const cand = [];
  let day = null;
  list.forEach((m, i) => {
    const d = dayOf(m);
    if (d != null) day = d;
    if (journey.has(m) && eligible(m)) cand.push({ i, day });
  });
  if (cand.length < total || total < 2) return list;

  let picks;
  const days = [...new Set(cand.map(c => c.day).filter(d => d != null))].sort((a, b) => a - b);
  if (days.length >= 2) {
    const byDay = new Map();
    cand.forEach((c, ci) => { const d = c.day ?? days[0]; if (!byDay.has(d)) byDay.set(d, []); byDay.get(d).push(ci); });
    // The day each piece belongs to, evenly over the days that have missions.
    const perDay = new Map();
    for (let k = 0; k < total; k++) {
      const d = days[Math.round(k * (days.length - 1) / (total - 1))];
      if (!perDay.has(d)) perDay.set(d, []);
      perDay.get(d).push(k);
    }
    const used = new Set();
    picks = [];
    const nearestFree = (target) => {
      for (let off = 0; off < cand.length; off++) {
        for (const ci of [target + off, target - off]) if (ci >= 0 && ci < cand.length && !used.has(ci)) return ci;
      }
      return -1;
    };
    for (const [d, ks] of [...perDay.entries()].sort((a, b) => a[0] - b[0])) {
      const ms = byDay.get(d) || [];
      ks.forEach((k, j) => {
        let pos;
        if (ks.length === 1) pos = k === 0 ? 0 : k === total - 1 ? ms.length - 1 : Math.floor((ms.length - 1) / 2);
        else pos = Math.round(j * (ms.length - 1) / (ks.length - 1));
        const ci = nearestFree(ms[Math.max(0, Math.min(ms.length - 1, pos))] ?? 0);
        used.add(ci);
        picks.push(ci);
      });
    }
  } else {
    picks = Array.from({ length: total }, (_, k) => Math.round(k * (cand.length - 1) / (total - 1)));
  }
  // Piece numbers follow the trip's order: piece 1 first, the last piece at the end.
  picks.sort((a, b) => a - b);
  const pieceAt = new Map(picks.map((ci, k) => [cand[ci].i, k + 1]));
  return list.map((m, i) => (pieceAt.has(i) ? { ...m, puzzlePiece: pieceAt.get(i) } : m));
}

module.exports = { assignPuzzlePieces, dayOf };
