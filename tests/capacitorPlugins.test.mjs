// A Capacitor plugin must never be the resolved value of a promise (returned from an async
// function, or passed to resolve): awaiting it reads its .then, and on Android the plugin
// treats that as a native method call - "FirebaseAuthentication.then() is not implemented on
// android" - which froze Google sign-in in the app. Return it inside an object instead.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const files = [];
for (const dir of ["lib", "components", "app"]) {
  const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(m?js|jsx)$/.test(f.name)) files.push(p); } };
  walk(dir);
}
const bad = [];
for (const f of files) {
  const src = fs.readFileSync(f, "utf8");
  // return (await import("@capacitor...")).Plugin   /   => (await import("...")).Plugin
  for (const m of src.matchAll(/(?:return|=>)\s*\(\s*await\s+import\(\s*["'](@capacitor[^"']*|@capgo[^"']*)["']\s*\)\s*\)\s*\.\s*[A-Z]\w*/g)) bad.push(`${f}: ${m[0]}`);
  // const { X } = await import("@capacitor..."); ... return X;  (in the same small function)
  for (const m of src.matchAll(/const\s*\{\s*([A-Z]\w*)\s*\}\s*=\s*await\s+import\(\s*["'](?:@capacitor|@capgo)[^"']*["']\s*\);?\s*return\s+(\w+)\s*;/g)) if (m[1] === m[2]) bad.push(`${f}: return ${m[1]}`);
}
assert.deepEqual(bad, [], "Capacitor plugin returned from an async function:\n" + bad.join("\n"));
console.log(`capacitorPlugins: no plugin is the resolved value of a promise (${files.length} files)`);
