"use client";
// Accessibility settings (components/AccessibilityMenu.js), applied as data-a11y-* attributes on
// <html> (styles in app/experience-guidance.css) and remembered on this device. Reading aloud
// uses the phone's own speech engine in the apps (@capacitor-community/text-to-speech) and the
// browser's speech synthesis on the website.
import { Capacitor } from "@capacitor/core";

const KEY = "morivo_a11y";
export const TEXT_STEPS = [1, 1.12, 1.25, 1.4];
export const DEFAULTS = { text: 0, contrast: false, grayscale: false, links: false, font: false, spacing: false, motion: false, cursor: false, focus: false, read: false };

export function loadA11y() {
  try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) || "{}")) }; } catch { return { ...DEFAULTS }; }
}
export function saveA11y(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

export function applyA11y(s) {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  const set = (name, on) => { if (on) el.setAttribute(`data-a11y-${name}`, typeof on === "boolean" ? "1" : String(on)); else el.removeAttribute(`data-a11y-${name}`); };
  set("text", s.text > 0 ? s.text : false);
  for (const k of ["contrast", "grayscale", "links", "font", "spacing", "motion", "cursor", "focus", "read"]) set(k, !!s[k]);
}
export const isChanged = s => Object.keys(DEFAULTS).some(k => s[k] !== DEFAULTS[k]);

const voiceLang = lang => ({ he: "he-IL", en: "en-US", de: "de-DE", pl: "pl-PL", el: "el-GR", hu: "hu-HU", ja: "ja-JP", it: "it-IT", th: "th-TH" }[lang] || "en-US");
// The text's own language wins (Hebrew letters read in Hebrew), then the app language.
const langOf = (text, lang) => (/[֐-׿]/.test(text) ? "he" : /[぀-ヿ一-鿿]/.test(text) ? "ja" : /[฀-๿]/.test(text) ? "th" : /[Ͱ-Ͽ]/.test(text) ? "el" : lang === "he" ? "en" : lang);

export function speechAvailable() {
  return Capacitor.isNativePlatform() || (typeof window !== "undefined" && "speechSynthesis" in window);
}

export async function speak(text, lang, rate = 1) {
  const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 4000);
  if (!clean) return;
  await stopSpeaking();
  const l = voiceLang(langOf(clean, lang));
  if (Capacitor.isNativePlatform()) {
    const { TextToSpeech } = await import("@capacitor-community/text-to-speech");
    await TextToSpeech.speak({ text: clean, lang: l, rate, category: "playback" }).catch(() => {});
    return;
  }
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = l; u.rate = rate;
  const voice = window.speechSynthesis.getVoices().find(v => v.lang?.toLowerCase().startsWith(l.slice(0, 2).toLowerCase()));
  if (voice) u.voice = voice;
  // Resolves when reading ends, so the "Stop reading" button goes away by itself.
  return new Promise(resolve => { u.onend = u.onerror = () => resolve(); window.speechSynthesis.speak(u); });
}

export async function stopSpeaking() {
  try {
    if (Capacitor.isNativePlatform()) { const { TextToSpeech } = await import("@capacitor-community/text-to-speech"); await TextToSpeech.stop(); }
    else if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  } catch {}
}
