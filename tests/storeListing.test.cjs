// Every store text in store/LISTING.md fits the store's character limit (the consoles refuse
// longer texts, and a cut-off description looks careless).
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const md = fs.readFileSync(path.join(__dirname, "../store/LISTING.md"), "utf8");
const len = s => [...s].length;
// [heading text, limit]: checked under both the Hebrew and the English section.
const LIMITS = [
  [/^### (שם האפליקציה|App name)/, 30],
  [/^### (כותרת משנה|Subtitle)/, 30],
  [/^### (תיאור קצר|Short description)/, 80],
  [/^### (טקסט קידום|Promotional text)/, 170],
  [/^### (תיאור מלא|Full description)/, 4000],
  [/^### (מילות מפתח|Keywords)/, 100],
];
const lines = md.split("\n");
let checked = 0;
lines.forEach((line, i) => {
  const rule = LIMITS.find(([re]) => re.test(line));
  if (!rule) return;
  // The texts under this heading: inline `...` values, or one fenced block.
  const rest = lines.slice(i + 1, lines.findIndex((l, j) => j > i && /^#{2,3} /.test(l)));
  const fence = rest.findIndex(l => l.startsWith("```"));
  const values = fence >= 0 && !/`[^`]+`/.test(rest.slice(0, fence).join(""))
    ? [rest.slice(fence + 1, rest.findIndex((l, j) => j > fence && l.startsWith("```"))).join("\n")]
    : rest.flatMap(l => [...l.matchAll(/`([^`]+)`/g)].map(m => m[1]));
  assert.ok(values.length, `no text under "${line}"`);
  for (const v of values) {
    assert.ok(len(v) <= rule[1], `"${line}": ${len(v)} > ${rule[1]} characters: ${v.slice(0, 60)}`);
    checked++;
  }
});
assert.ok(checked >= 14, `only ${checked} texts found`);
// App Store keywords: comma-separated, no spaces after commas (spaces waste characters).
for (const m of md.matchAll(/### (?:מילות מפתח|Keywords)[^\n]*\n`([^`]+)`/g)) assert.ok(!/, /.test(m[1]), "keywords: no space after commas");
console.log(`storeListing: ${checked} texts within limits`);
