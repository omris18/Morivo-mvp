// The website's pricing page must show the app's own prices (functions/plans.js TIERS), never
// prices typed into the site - so changing a price in one place changes it everywhere.
import assert from "node:assert/strict";
import fs from "node:fs";
const page = fs.readFileSync("app/site/pricing/page.js", "utf8");
assert.match(page, /import \{ TIERS, UPGRADES, formatPrice \} from "..\/..\/..\/lib\/plans"/);
assert.match(page, /UPGRADES\.map/);
assert.match(page, /TIERS\.map/);
const content = fs.readFileSync("lib/siteContent.js", "utf8") + page;
assert.doesNotMatch(content, /\d+(\.\d+)?\s*₪|₪\s*\d|\d+\.\d0\b/, "a price typed into the site");
console.log("sitePricing: the site shows the app's TIERS, no typed prices");
