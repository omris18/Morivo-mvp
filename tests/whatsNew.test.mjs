// lib/whatsNew.js: newest first, never ahead of the app's version, Hebrew and English for each,
// and only what is newer than the version this device last saw.
import assert from "node:assert/strict";
import fs from "node:fs";
import {WHATS_NEW,entriesSince,versionCompare} from "../lib/whatsNew.js";
const current=JSON.parse(fs.readFileSync("package.json","utf8")).version;
for(let i=1;i<WHATS_NEW.length;i++)assert.ok(versionCompare(WHATS_NEW[i-1].version,WHATS_NEW[i].version)>0,"newest first");
assert.ok(versionCompare(WHATS_NEW[0].version,current)<=0,"no entry ahead of package.json");
for(const e of WHATS_NEW){assert.ok(e.he.length&&e.he.length===e.en.length,e.version);assert.match(e.date,/^\d{4}-\d{2}-\d{2}$/)}
assert.deepEqual(entriesSince("1.20.0","1.22.0").map(e=>e.version),["1.22.0","1.21.0"]);
assert.deepEqual(entriesSince("1.22.0","1.22.0"),[]);
assert.deepEqual(entriesSince("1.19.5","1.21.0").map(e=>e.version),["1.21.0","1.20.0"]);
assert.ok(versionCompare("1.10.0","1.9.9")>0);
console.log("whatsNew: ordered, not ahead of the app, both languages, only what's new since the last version seen");
