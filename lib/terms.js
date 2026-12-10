"use client";
// Client side of functions/terms.js: has this person accepted the current terms and privacy
// policy, and if not, ask (components/TermsDialog.js) and record it on the server.
// Remembered per account on this device, so nobody is asked twice for the same version.
import { httpsCallable } from "firebase/functions";
import { auth, functions, firebaseConfigured } from "./firebase";
import { ensureUser } from "./morivoData";
import termsVersion from "../functions/termsVersion";
import { askTerms, readBoth } from "../components/TermsDialog";

export const TERMS_VERSION = termsVersion.TERMS_VERSION;
const key = uid => `morivo_terms_${uid}`;
export function acceptedLocally(uid) { try { return !!uid && localStorage.getItem(key(uid)) === TERMS_VERSION; } catch { return false; } }
export function rememberAccepted(uid) { try { if (uid) localStorage.setItem(key(uid), TERMS_VERSION); } catch {} }

export async function acceptTermsRemote(context, experienceId = null) {
  const user = await ensureUser();
  await httpsCallable(functions, "acceptTerms")({ version: TERMS_VERSION, context, termsRead: readBoth(), ...(experienceId ? { experienceId } : {}) });
  rememberAccepted(user?.uid);
}

// Sign-up records its acceptance right after the account is created; the sign-in gate waits for
// that instead of asking again.
let pending = null;
export function recordingAcceptance(promise) { pending = promise.finally(() => { pending = null; }); return pending; }

// True when the current person has accepted the current version - asking them if needed.
// `record: false` only asks (joining records the acceptance itself, in the same transaction).
export async function ensureTerms({ lang, dir, context, experienceId = null, record = true } = {}) {
  if (!firebaseConfigured) return true;
  if (pending) await pending.catch(() => {});
  const user = auth.currentUser || await ensureUser();
  if (acceptedLocally(user?.uid)) return true;
  try {
    const { data } = await httpsCallable(functions, "acceptTerms")({ action: "status" });
    if (data?.accepted) { rememberAccepted(user?.uid); return true; }
  } catch {}
  if (!(await askTerms({ lang, dir }))) return false;
  if (record) await acceptTermsRemote(context, experienceId);
  return true;
}
