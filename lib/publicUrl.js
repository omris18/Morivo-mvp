import { Capacitor } from "@capacitor/core";

// The live site, used by the installed Android/iOS app when NEXT_PUBLIC_PUBLIC_URL isn't set at
// build time - inside the app the page's own address is the internal https://localhost, which
// nobody else can open.
export const LIVE_SITE_URL = "https://morivo-mvp-omris18s-projects.vercel.app";

// The address links are shared with (join links, QR codes, memory book links, personal codes).
// NEXT_PUBLIC_PUBLIC_URL (e.g. https://morivo.app) wins when set: links made inside the
// Android/iOS app would otherwise point at the app's internal https://localhost, and links made
// from a password-protected Vercel preview would ask guests to log in to Vercel.
export function publicBaseUrl() {
  const configured = String(process.env.NEXT_PUBLIC_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  if (configured) return `${configured}/`;
  if (typeof window === "undefined") return "/";
  if (Capacitor.isNativePlatform()) return `${LIVE_SITE_URL}/`;
  return `${window.location.origin}${window.location.pathname}`;
}

// The Morivo website (app/site): the company domain once NEXT_PUBLIC_PUBLIC_URL is set; inside the
// apps the live site (not the app's internal copy); otherwise this site's own /site.
export function websiteUrl() {
  const configured = String(process.env.NEXT_PUBLIC_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  if (configured) return `${configured}/site`;
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) return `${LIVE_SITE_URL}/site`;
  return "/site";
}
