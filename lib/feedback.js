"use client";
// Client side of functions/feedback.js: the ⚠ report button, automatic error reports and the
// master inbox. Also the small context every report carries - which screen, app version and
// platform - so a report can be reproduced without asking the person.
import { httpsCallable } from "firebase/functions";
import { Capacitor } from "@capacitor/core";
import { auth, functions, firebaseConfigured } from "./firebase";
import { ensureUser } from "./morivoData";
import pkg from "../package.json";

export const APP_VERSION = pkg.version;

// The last few errors this session hit, attached to a bug report (lib/errorReporter.js fills it).
const recentErrors = [];
export function rememberError(message) {
  if (!message) return;
  recentErrors.unshift(String(message).slice(0, 300));
  recentErrors.length = Math.min(recentErrors.length, 3);
}

export function reportContext({ view, experienceId, lang } = {}) {
  const w = typeof window !== "undefined" ? window : null;
  return {
    view: view || "", experienceId: experienceId || null, lang: lang || "",
    path: w ? w.location.pathname : "", appVersion: APP_VERSION,
    platform: Capacitor.getPlatform(), screen: w ? `${w.innerWidth}x${w.innerHeight}` : "",
    userAgent: w ? navigator.userAgent : "", recentErrors: [...recentErrors],
  };
}

// A photo or screenshot, shrunk to at most 1280px as a JPEG so it uploads quickly.
export async function shrinkImage(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally { URL.revokeObjectURL(url); }
}

export async function submitFeedbackRemote({ kind, text, wantsReply, contact, image, context }) {
  if (!firebaseConfigured) throw new Error("offline");
  await ensureUser();
  return (await httpsCallable(functions, "submitFeedback")({ kind, text, wantsReply, contact, image, context })).data;
}

// Errors are reported only for someone already signed in (anonymous participants too) - an error
// never signs anyone in by itself.
export async function reportClientErrorRemote(payload) {
  if (!firebaseConfigured || !auth?.currentUser) return;
  try { await httpsCallable(functions, "reportClientError")(payload); } catch {}
}

export async function masterInboxRemote(data = {}) {
  await ensureUser();
  return (await httpsCallable(functions, "masterInbox")(data)).data;
}
