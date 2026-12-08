// Links that come from trip data (poll options, hotel and attraction suggestions) are made
// clickable only when they are ordinary web addresses. Anything else - a "javascript:" link an
// organizer typed into the data, say - would run code on participants' phones.
export function safeHref(url) {
  try {
    const u = new URL(String(url || ""));
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : undefined;
  } catch {
    return undefined;
  }
}
