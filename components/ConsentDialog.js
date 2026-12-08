"use client";
// A clear "before we do this" dialog (consent screens reviewed with the lawyer): what happens,
// a way to say no, and nothing happens until the person confirms. askConsent() resolves true
// only on the confirm button; Escape, the backdrop and the cancel button all resolve false.
import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";

function Dialog({ title, body, confirmLabel, cancelLabel, dir, onDone }) {
  const confirmRef = useRef(null);
  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = e => { if (e.key === "Escape") onDone(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);
  return <div className="consentOverlay" dir={dir} role="presentation" onClick={() => onDone(false)}>
    <div className="consentCard" role="dialog" aria-modal="true" aria-labelledby="consent-title" onClick={e => e.stopPropagation()}>
      <h3 id="consent-title">{title}</h3>
      {(Array.isArray(body) ? body : [body]).map((p, i) => <p key={i}>{p}</p>)}
      <div className="consentActions">
        <button type="button" onClick={() => onDone(false)}>{cancelLabel}</button>
        <button type="button" className="primary" ref={confirmRef} onClick={() => onDone(true)}>{confirmLabel}</button>
      </div>
    </div>
  </div>;
}

export function askConsent({ title, body, confirmLabel, cancelLabel, dir = "rtl" }) {
  if (typeof document === "undefined") return Promise.resolve(false);
  return new Promise(resolve => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = answer => { root.unmount(); host.remove(); resolve(answer); };
    root.render(<Dialog title={title} body={body} confirmLabel={confirmLabel} cancelLabel={cancelLabel} dir={dir} onDone={done} />);
  });
}

// Remembered per device, so a notice someone already accepted isn't asked again every time.
export function consentGiven(key) { try { return window.localStorage.getItem("morivo_consent_" + key) === "1"; } catch { return false; } }
export function rememberConsent(key) { try { window.localStorage.setItem("morivo_consent_" + key, "1"); } catch {} }
