// Only Morivo's own site, apps and local development may call the Cloud Functions from a
// browser (functions/origins.js) - a copy of the code on someone else's website may not.
const assert = require("assert");
const { ALLOWED_ORIGINS } = require("../functions/origins");
const allowed = o => ALLOWED_ORIGINS.some(a => (typeof a === "string" ? a === o : a.test(o)));
for (const o of ["https://morivo-mvp-omris18s-projects.vercel.app", "https://morivo-mvp-git-main-omris18s-projects.vercel.app",
  "https://morivo-mvp-a1b2c3d4e-omris18s-projects.vercel.app", "https://morivo-plbkik27b-omris18s-projects.vercel.app", "https://morivo-mvp-l6ep.vercel.app", "https://morivo-git-main-omris18s-projects.vercel.app", "https://morivo.com", "https://www.getmorivo.com", "https://morivo.co.il",
  "https://localhost", "capacitor://localhost", "http://localhost:3000", "http://127.0.0.1:4174"]) assert.ok(allowed(o), `should allow ${o}`);
for (const o of ["https://evil.com", "https://morivo-mvp.vercel.app.evil.com", "https://morivo-mvp-copy.vercel.app", "https://evilmorivo.com",
  "https://morivo.com.evil.com", "http://morivo.com", "https://localhost.evil.com", "null", "https://morivo-omris18s-projects.vercel.app.evil.com", "https://morivo-copy-otheruser.vercel.app", "https://morivo-mvp-l6ep.vercel.app.evil.com", "https://morivo-mvp-l6epx.vercel.app"]) assert.ok(!allowed(o), `should refuse ${o}`);
console.log("origins: Morivo's site, apps and dev allowed; copies elsewhere refused");
