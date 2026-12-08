import journeyProgress from "../functions/journeyProgress.js";
import coordination from "../functions/coordination.js";
// A puzzle piece unlocks when the participant completes the mission the organizer
// assigned that piece number to (mission.puzzlePiece, 1..totalPieces) - not every
// mission, and not in upload order, so the organizer controls the reveal pace.
export function unlockedPieces(flow, completedMissionIds, totalPieces) {
  flow=coordination.journeyFlow(flow||[]);
  const completed = new Set(completedMissionIds || []);
  const unlocked = new Set();
  (flow || []).forEach(m => {
    const piece = Number(m.puzzlePiece);
    if (Number.isInteger(piece) && piece >= 1 && piece <= totalPieces && completed.has(m.id)) unlocked.add(piece);
  });
  if(flow.length && !flow.some(m=>Number(m.puzzlePiece)>0)) {
    const count=flow.filter(m=>completed.has(m.id)).length;
    for(let n=1;n<=Math.floor(count/flow.length*totalPieces);n++)unlocked.add(n);
  }
  if(flow.length&&flow.every(m=>completed.has(m.id)))for(let n=1;n<=totalPieces;n++)unlocked.add(n);
  return unlocked;
}

// Maps grid position -> piece number, shuffled so pieces unlocked back-to-back (n, n+1)
// don't land in neighboring grid cells - a predictable left-to-right reveal would make the
// "which piece unlocks next" mechanic pointless the moment two adjacent missions complete.
export function shufflePieceLayout(totalPieces, cols = 4, random = Math.random) {
  const layout = Array.from({ length: totalPieces }, (_, i) => i + 1);
  for (let i = layout.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [layout[i], layout[j]] = [layout[j], layout[i]];
  }
  const posOf = n => layout.indexOf(n);
  const cell = idx => ({ col: idx % cols, row: Math.floor(idx / cols) });
  const adjacent = (a, b) => { const ca = cell(a), cb = cell(b); return Math.abs(ca.col - cb.col) + Math.abs(ca.row - cb.row) === 1; };
  const firstViolation = () => { for (let n = 1; n < totalPieces; n++) if (adjacent(posOf(n), posOf(n + 1))) return n; return -1; };
  // Fixing one pair can un-fix an earlier one (its swap partner might be a piece we already
  // placed apart from its neighbor), so this re-scans from the top after every swap instead
  // of a single forward pass - it always converges for grids this small.
  let n, globalAttempts = 0;
  while ((n = firstViolation()) !== -1 && globalAttempts < 200) {
    const idxB = posOf(n + 1);
    const swapWith = Math.floor(random() * totalPieces);
    if (swapWith !== idxB) [layout[idxB], layout[swapWith]] = [layout[swapWith], layout[idxB]];
    globalAttempts++;
  }
  return layout;
}

// Layout normalized to identity order (piece N at grid index N-1) whenever none was
// generated yet, so older experiences without a stored layout still render correctly.
function resolveLayout(layout, totalPieces) {
  return Array.isArray(layout) && layout.length === totalPieces ? layout : Array.from({ length: totalPieces }, (_, i) => i + 1);
}
export function pieceAtGridIndex(layout, totalPieces, gridIndex) {
  return resolveLayout(layout, totalPieces)[gridIndex];
}
export function gridIndexForPiece(layout, totalPieces, piece) {
  const idx = resolveLayout(layout, totalPieces).indexOf(piece);
  return idx >= 0 ? idx : piece - 1;
}

// A completed chosen route can legitimately skip branch alternatives. Its finale is whole.
export function puzzleCompletedIds(flow,progress=[]){
 if(progress.some(p=>journeyProgress.normalizeProgress(p,flow).journeyEnded))return coordination.journeyFlow(flow).map(m=>m.id);
 return [...new Set(progress.flatMap(p=>p.completedMissionIds||[]))];
}

// A repeatable random sequence from a text (the experience id), so a layout made on the fly is
// the same on every phone.
function seededRandom(seed) {
  let h = 2166136261;
  for (const ch of String(seed || "morivo")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000003) / 1000003; };
}

// The picture the puzzle is cut from, with the shape its grid needs (width / height):
// 1. the cartoon drawn from the family photo (functions/familyPuzzleCartoon.js),
// 2. the family photo itself while the drawing isn't ready,
// 3. no family photo yet: the trip illustration drawn from the experience description, so the
//    pieces are never empty (Studio warns the organizer that the family photo is missing).
// source: "cartoon" | "photo" | "trip". Null when there is no picture at all.
export function puzzleImage(puzzle, experience) {
  const totalPieces = Number(puzzle?.totalPieces) || 8;
  if (puzzle?.cartoonUrl) return { ...puzzle, totalPieces, url: puzzle.cartoonUrl, aspect: Number(puzzle.cartoonAspect) || 1.5, source: "cartoon" };
  if (puzzle?.url) return { ...puzzle, totalPieces, aspect: Number(puzzle.aspect) || 2, source: "photo" };
  const art = experience?.routeArtwork?.url;
  if (art) return { url: art, totalPieces: 8, layout: shufflePieceLayout(8, 4, seededRandom(experience.id)), aspect: 1.5, source: "trip" };
  return null;
}
