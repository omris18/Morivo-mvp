// Copies package.json's version into the iOS project (MARKETING_VERSION = "1.9.0",
// CURRENT_PROJECT_VERSION = 1009000 - the same whole number Android's build.gradle derives, so
// both stores always see a version that grows with every release).
// Runs as part of `npm run cap:sync` and in the iOS build workflow.
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const { version } = require(path.join(ROOT, "package.json"));

function buildNumber(v) {
  const [major, minor, patch] = String(v).split(".").map(n => parseInt(n, 10) || 0);
  return major * 1000000 + minor * 1000 + patch;
}

function syncIos(text, v = version) {
  return text
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${v};`)
    .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${buildNumber(v)};`);
}

if (require.main === module) {
  const file = path.join(ROOT, "ios/App/App.xcodeproj/project.pbxproj");
  const before = fs.readFileSync(file, "utf8");
  const after = syncIos(before);
  if (after !== before) fs.writeFileSync(file, after);
  console.log(`iOS version ${version} (build ${buildNumber(version)})${after === before ? " - already up to date" : ""}`);
}
module.exports = { buildNumber, syncIos };
