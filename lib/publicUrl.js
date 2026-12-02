// The address links are shared with (join links, QR codes, memory book links, personal codes).
// NEXT_PUBLIC_PUBLIC_URL (e.g. https://morivo.app) wins when set: links made inside the
// Android/iOS app would otherwise point at the app's internal https://localhost, and links made
// from a password-protected Vercel preview would ask guests to log in to Vercel.
export function publicBaseUrl() {
  const configured = String(process.env.NEXT_PUBLIC_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  if (configured) return `${configured}/`;
  if (typeof window === "undefined") return "/";
  return `${window.location.origin}${window.location.pathname}`;
}
