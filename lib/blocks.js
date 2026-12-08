"use client";
// "Block" for participants: hide one participant's photos and answers on this device, in this
// experience. It's personal (others still see them); to remove content for everyone, report it.
const key = eid => "morivo_blocked_" + eid;
export function blockedUids(eid) {
  try { const v = JSON.parse(window.localStorage.getItem(key(eid)) || "[]"); return Array.isArray(v) ? v.filter(x => typeof x === "string") : []; } catch { return []; }
}
export function blockUid(eid, uid) {
  if (!eid || !uid) return;
  try { window.localStorage.setItem(key(eid), JSON.stringify([...new Set([...blockedUids(eid), uid])])); } catch {}
  try { window.dispatchEvent(new Event("morivo:blocks")); } catch {}
}
export function unblockAll(eid) {
  try { window.localStorage.removeItem(key(eid)); } catch {}
  try { window.dispatchEvent(new Event("morivo:blocks")); } catch {}
}
