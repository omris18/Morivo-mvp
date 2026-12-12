// Android back button: inner screens step back to their parent, home screens leave the app.
import assert from "assert";
import { backTarget } from "../lib/nativeBack.js";

assert.strictEqual(backTarget("family"), "studio");
for (const v of ["studio", "runtime", "memory"]) assert.strictEqual(backTarget(v), "hub", v);
for (const v of ["hub", "ai", "master"]) assert.strictEqual(backTarget(v), "dashboard", v);
for (const v of ["dashboard", "participant", "portal", "memoryPublic"]) assert.strictEqual(backTarget(v), null, v);
console.log("nativeBack tests passed");
