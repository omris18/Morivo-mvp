// The account a store purchase belongs to - the same value functions/storePurchases.js
// accountToken() computes from the uid on the server: a UUID made from SHA-256 of
// "morivo-account:<uid>" (StoreKit's appAccountToken must be a UUID; Google Play takes it as the
// obfuscated account id). The uid itself never goes to the stores.
export async function storeAccountToken(uid) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("morivo-account:" + uid)));
  const h = [...bytes].map(b => b.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
