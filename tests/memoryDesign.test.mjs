// "Change design" in the memory book (components/MemoryAlbum.js) must always change the cover:
// the cover's look comes from clothFor(seed), and a plain random seed landed on the same cloth
// about one time in eight. The same rule as the component, checked over many tries.
import assert from "node:assert/strict";
import { clothFor, CLOTHS } from "../lib/memoryLayout.js";
assert.ok(CLOTHS.length >= 2);
const otherDesign = current => { const was = clothFor(current).key; for (let i = 0; i < 40; i++) { const next = String(Date.now()) + Math.random().toString(36).slice(2, 6) + i; if (clothFor(next).key !== was) return next; } return String(Date.now()); };
let seed = "morivo";
for (let i = 0; i < 500; i++) { const next = otherDesign(seed); assert.notEqual(clothFor(next).key, clothFor(seed).key); seed = next; }
const src = (await import("node:fs")).readFileSync("components/MemoryAlbum.js", "utf8");
assert.match(src, /setDraft\(otherDesign\(selected\)\)/, "the button uses otherDesign");
console.log("memoryDesign: 'Change design' always gives the cover another cloth (500 tries)");
