import assert from 'node:assert/strict';
import {unlockedPieces,puzzleCompletedIds} from '../lib/familyPuzzle.js';
const flow=Array.from({length:4},(_,i)=>({id:`m${i}`}));
const withPolls=[{id:'poll',isCoordination:true},...flow];
assert.equal(unlockedPieces(withPolls,['poll'],8).size,0);
assert.equal(unlockedPieces(withPolls,['m0','m1'],8).size,4);
assert.equal(unlockedPieces(withPolls,['m0','m0'],8).size,2);
assert.equal(unlockedPieces(withPolls,flow.map(m=>m.id),8).size,8);
assert.deepEqual([...unlockedPieces([{id:'m',puzzlePiece:3},{id:'n'}],['m'],8)],[3]);
assert.equal(unlockedPieces([],[],8).size,0);
console.log('Puzzle reveal: union of completed missions, no duplicate rewards or poll pieces, full finale');

assert.equal(unlockedPieces(flow,puzzleCompletedIds(flow,[{progressVersion:2,journeyEnded:true,completedMissionIds:['m0'],skippedMissionIds:['m1','m2','m3']}]),8).size,8);
assert.deepEqual(puzzleCompletedIds(flow,[{completedMissionIds:['m0']},{completedMissionIds:['m1']}]),['m0','m1']);

// The picture the puzzle is cut from: drawing > photo > trip illustration (lib/familyPuzzle.js).
{
  const { puzzleImage } = await import("../lib/familyPuzzle.js");
  const exp = { id: "trip-1", routeArtwork: { url: "trip.png" } };
  const photo = { url: "photo.jpg", storagePath: "p", totalPieces: 8, layout: [1,2,3,4,5,6,7,8], aspect: 1.333 };
  let r = puzzleImage({ ...photo, cartoonUrl: "cartoon.png" }, exp);
  if (r.source !== "cartoon" || r.url !== "cartoon.png" || r.aspect !== 1.5) throw new Error("cartoon first");
  r = puzzleImage(photo, exp);
  if (r.source !== "photo" || r.url !== "photo.jpg" || r.aspect !== 1.333) throw new Error("photo while no cartoon");
  if (puzzleImage({ url: "old.jpg" }, exp).aspect !== 2) throw new Error("older puzzles keep their 2:1 grid");
  r = puzzleImage(null, exp);
  if (r.source !== "trip" || r.url !== "trip.png" || r.layout.length !== 8) throw new Error("trip illustration when no photo");
  // The same layout on every device.
  if (JSON.stringify(puzzleImage(null, exp).layout) !== JSON.stringify(r.layout)) throw new Error("stable layout");
  if (puzzleImage(null, { id: "x" }) !== null) throw new Error("nothing to show");
  console.log("puzzleImage: drawing, photo, then trip illustration");
}
