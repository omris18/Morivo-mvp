"use client";
// Links inside the installed Android/iOS app. The app's web view ignores "open in a new tab"
// links (target="_blank") - hotel and attraction links, maps, the join screen, the website -
// so tapping them did nothing. Here every such link, and every link to another site, opens in
// the phone's browser (or its maps / mail / phone app): navigating the web view to an address
// that isn't the app's own makes Capacitor hand it to the system instead of loading it inside.
// An app page opened "in a new tab" (the privacy policy, the terms) opens on the live site,
// since the app's internal copy (https://localhost) can't be opened outside the app.

const SCHEMES = /^(https?|mailto|tel|sms|geo|whatsapp|intent):$/;

// Where a tapped link should go outside the app, or null to leave it to the web view.
export function externalTarget({ href, target, download }, { origin, publicBase }) {
  if (!href || href.startsWith("#") || download) return null;
  let url;
  try { url = new URL(href, origin + "/"); } catch { return null; }
  if (!SCHEMES.test(url.protocol)) return null;
  const newTab = target === "_blank";
  if (/^https?:$/.test(url.protocol) && url.origin === origin) {
    if (!newTab) return null; // an ordinary link inside the app
    return String(publicBase).replace(/\/+$/, "") + url.pathname.replace(/\.html$/, "") + url.search + url.hash;
  }
  return url.href;
}

let installed = false;
export async function installNativeLinks() {
  if (installed || typeof window === "undefined") return;
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return;
  const { publicBaseUrl } = await import("./publicUrl");
  installed = true;
  document.addEventListener("click", e => {
    if (e.defaultPrevented || e.button > 0) return;
    const a = e.target?.closest?.("a[href]");
    if (!a) return;
    const to = externalTarget(
      { href: a.getAttribute("href"), target: a.getAttribute("target") || "", download: a.hasAttribute("download") },
      { origin: window.location.origin, publicBase: publicBaseUrl() });
    if (!to) return;
    e.preventDefault();
    window.location.href = to;
  });
}
