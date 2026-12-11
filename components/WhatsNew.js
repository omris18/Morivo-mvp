"use client";
// "What's new": after an update, a short list of what changed since the version this device last
// saw (lib/whatsNew.js). Shown once per update; anyone can open it again from the menu
// (openWhatsNew). Someone opening the app for the first time doesn't get it.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { WHATS_NEW, entriesSince } from "../lib/whatsNew";
import { APP_VERSION } from "../lib/feedback";
import { tx, txf } from "../lib/i18n";

const KEY = "morivo_whats_new_seen";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = v => { try { localStorage.setItem(KEY, v); } catch {} };

export function openWhatsNew() { if (typeof window !== "undefined") window.dispatchEvent(new Event("morivo:whatsnew")); }

export default function WhatsNew({ lang, dir }) {
  const [entries, setEntries] = useState(null);
  useEffect(() => {
    const seen = read();
    if (!seen) write(APP_VERSION);
    else if (seen !== APP_VERSION) {
      const fresh = entriesSince(seen, APP_VERSION);
      if (fresh.length) setEntries(fresh); else write(APP_VERSION);
    }
    const open = () => setEntries(WHATS_NEW.slice(0, 6));
    window.addEventListener("morivo:whatsnew", open);
    return () => window.removeEventListener("morivo:whatsnew", open);
  }, []);
  useEffect(() => {
    if (!entries) return;
    const onKey = e => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  function close() { write(APP_VERSION); setEntries(null); }
  if (!entries) return null;
  const fmt = d => { try { return new Date(d + "T12:00:00").toLocaleDateString(lang === "he" ? "he-IL" : lang || "en", { day: "numeric", month: "long", year: "numeric" }); } catch { return d; } };
  return createPortal(<div className="consentOverlay" dir={dir} role="presentation" onClick={close}>
    <div className="consentCard whatsNewCard" role="dialog" aria-modal="true" aria-labelledby="whats-new-title" onClick={e => e.stopPropagation()}>
      <div className="whatsNewHead"><span aria-hidden="true">✨</span><div><h3 id="whats-new-title">{tx(lang, "מה חדש ב-Morivo", "What's new in Morivo")}</h3>
        <small>{txf(lang, "הגרסה שלכם: {0}", "Your version: {0}", APP_VERSION)}</small></div></div>
      {entries.map(e => <section key={e.version} className="whatsNewEntry">
        <h4><span dir="ltr">v{e.version}</span> · {fmt(e.date)}</h4>
        <ul>{(lang === "he" ? e.he : e.en).map((line, i) => <li key={i}>{line}</li>)}</ul>
      </section>)}
      <p className="whatsNewNote">{tx(lang, "יש לכם רעיון או שמשהו לא עובד? כפתור ⚠ בפינה השמאלית התחתונה.", "Have an idea, or something isn't working? Use the ⚠ button in the bottom-right corner.")}</p>
      <div className="consentActions"><button type="button" className="primary" autoFocus onClick={close}>{tx(lang, "מעולה, תודה", "Great, thanks")}</button></div>
    </div>
  </div>, document.body);
}
