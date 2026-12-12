"use client";
// Reports errors the app hits by itself (functions/feedback.js reportClientError), so problems
// show up in the master inbox before anyone writes in. Each distinct error is sent once per
// session and at most a few per session; the server counts them per error and version.
import { rememberError, reportClientErrorRemote, reportContext } from "./feedback";

const IGNORE = [/ResizeObserver loop/i, /^Script error\.?$/i, /Non-Error promise rejection captured/i, /cancelled|canceled|AbortError/i];
const MAX_PER_SESSION = 5;
let installed = false;
let getContext = () => ({});

export function setErrorContext(fn) { getContext = fn || (() => ({})); }

// Errors a screen catches itself (components/ViewErrorBoundary.js) are sent the same way.
let sendError = null;
export function reportError(error, source = "react") { sendError?.(error?.message || String(error || ""), error?.stack, source); }
export function installErrorReporter() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const sent = new Set();
  const send = (message, stack, source) => {
    message = String(message || "").slice(0, 300);
    if (!message || IGNORE.some(re => re.test(message))) return;
    rememberError(message);
    if (sent.has(message) || sent.size >= MAX_PER_SESSION) return;
    sent.add(message);
    reportClientErrorRemote({ message, stack: String(stack || "").slice(0, 1500), source: String(source || "").slice(0, 200), context: reportContext(getContext()) });
  };
  sendError = send;
  window.addEventListener("error", e => send(e.message || e.error?.message, e.error?.stack, e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : ""));
  window.addEventListener("unhandledrejection", e => {
    const r = e.reason;
    send(r?.message || (typeof r === "string" ? r : ""), r?.stack, r?.code ? `code ${r.code}` : "promise");
  });
}
