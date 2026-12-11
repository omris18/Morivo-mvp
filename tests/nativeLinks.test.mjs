// lib/nativeLinks.js: which taps inside the installed app open outside it.
import assert from "node:assert/strict";
import { externalTarget } from "../lib/nativeLinks.js";
const ctx = { origin: "https://localhost", publicBase: "https://morivo.example/" };
const go = (href, target = "", download = false) => externalTarget({ href, target, download }, ctx);
// Hotels, attractions, maps and other sites open in the browser, new tab or not.
assert.equal(go("https://www.booking.com/searchresults.html?ss=Naxos", "_blank"), "https://www.booking.com/searchresults.html?ss=Naxos");
assert.equal(go("https://maps.google.com/?q=1,2"), "https://maps.google.com/?q=1,2");
// The join screen link (the live site) opens in the browser too.
assert.equal(go("https://morivo.example/?join=MGREECE", "_blank"), "https://morivo.example/?join=MGREECE");
// App pages "in a new tab" open on the live site - the app's internal copy can't be opened outside.
assert.equal(go("/privacy?lang=he", "_blank"), "https://morivo.example/privacy?lang=he");
assert.equal(go("/terms.html", "_blank"), "https://morivo.example/terms");
// Ordinary in-app links, anchors, downloads and script links are left alone.
assert.equal(go("/?view=studio"), null);
assert.equal(go("#missions"), null);
assert.equal(go("https://cdn.example/photo.jpg", "_blank", true), null);
assert.equal(go("javascript:void(0)"), null);
assert.equal(go(""), null);
// Mail, phone and WhatsApp go to their apps.
assert.equal(go("mailto:hello@example.com"), "mailto:hello@example.com");
assert.equal(go("tel:+972500000000"), "tel:+972500000000");
console.log("nativeLinks: other sites, the join screen and new-tab app pages open outside the app; in-app links stay");
