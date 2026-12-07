// The native build number must grow with every release, or the stores refuse the upload.
const assert = require("assert");
const { buildNumber, syncIos } = require("../scripts/sync-native-version.js");

assert.strictEqual(buildNumber("1.9.0"), 1009000);
assert.strictEqual(buildNumber("1.10.2"), 1010002);
assert.strictEqual(buildNumber("2.0.0"), 2000000);
// Every bump CLAUDE.md asks for (patch, minor, major) gives a bigger number.
for (const [a, b] of [["1.9.0", "1.9.1"], ["1.9.99", "1.10.0"], ["1.99.999", "2.0.0"], ["1.9.9", "1.9.10"]])
  assert.ok(buildNumber(b) > buildNumber(a), `${b} should be above ${a}`);

const pbx = "MARKETING_VERSION = 1.0;\n\t\tCURRENT_PROJECT_VERSION = 1;\nMARKETING_VERSION = 1.0;";
const out = syncIos(pbx, "1.9.3");
assert.ok(!out.includes("1.0;"), "every MARKETING_VERSION is replaced");
assert.strictEqual(out.match(/MARKETING_VERSION = 1\.9\.3;/g).length, 2);
assert.ok(out.includes("CURRENT_PROJECT_VERSION = 1009003;"));
console.log("nativeVersion tests passed");
