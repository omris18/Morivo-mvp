"use client";
// One-time hand-off from the experience hub (components/ExperienceHub.js) to the Studio editor:
// which mission to open, an AI request to put in the box, or "add a mission". Read once.
export function takeFocus(kind) {
  try { const v = sessionStorage.getItem(`morivo_focus_${kind}`); if (v != null) sessionStorage.removeItem(`morivo_focus_${kind}`); return v; } catch { return null; }
}
export function scrollToSoon(selector) {
  setTimeout(() => { const el = document.querySelector(selector); el?.scrollIntoView({ behavior: "smooth", block: "center" }); if (el?.focus) el.focus({ preventScroll: true }); }, 450);
}
