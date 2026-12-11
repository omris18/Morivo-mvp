"use client";
// The accessibility menu - a button on every screen (website and apps), like the menus on Israeli
// websites: bigger text, reading aloud (tap a line to hear it, or the whole screen), high contrast,
// grayscale, highlighted links, a readable font, wider spacing, no animations, a big cursor and a
// strong keyboard focus. Settings stay on this device (lib/a11y.js). The phone's own screen reader
// (VoiceOver / TalkBack) and text size keep working as well.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { tx, txf } from "../lib/i18n";
import { DEFAULTS, TEXT_STEPS, applyA11y, isChanged, loadA11y, saveA11y, speak, speechAvailable, stopSpeaking } from "../lib/a11y";

export function AccessIcon({ size = 26 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <circle cx="12" cy="12" r="11.2" fill="#1f5fbf" stroke="#fff" strokeWidth="1.4"/>
    <circle cx="12" cy="6.2" r="1.7" fill="#fff"/>
    <path d="M6.3 9.1c1.9.5 3.8.8 5.7.8s3.8-.3 5.7-.8" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none"/>
    <path d="M12 9.9v4.3M12 14.2l-2.4 4.4M12 14.2l2.4 4.4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none"/>
  </svg>;
}

const READABLE = "p,h1,h2,h3,h4,h5,li,label,button,a,td,th,figcaption,blockquote,small,b,strong,span,legend,summary";

export default function AccessibilityMenu({ lang, dir, aboveNav = false }) {
  const [s, setS] = useState(DEFAULTS);
  const [open, setOpen] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const panelRef = useRef(null);
  useEffect(() => { const loaded = loadA11y(); setS(loaded); applyA11y(loaded); }, []);
  const update = patch => setS(prev => { const next = { ...prev, ...patch }; saveA11y(next); applyA11y(next); return next; });

  // Read mode: tapping a line of text reads it aloud (buttons and links still work as usual).
  useEffect(() => {
    if (!s.read) return;
    let last = null;
    const onClick = e => {
      if (e.target.closest?.(".a11yPanel,.a11yFab")) return;
      const el = e.target.closest?.(READABLE);
      const text = (el?.getAttribute?.("aria-label") || el?.innerText || "").trim();
      if (!text) return;
      if (last) last.classList.remove("a11yReading");
      el.classList.add("a11yReading"); last = el;
      speak(text, lang);
    };
    document.addEventListener("click", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); if (last) last.classList.remove("a11yReading"); stopSpeaking(); };
  }, [s.read, lang]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector("button")?.focus();
    const onKey = e => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function readScreen() {
    if (speaking) { await stopSpeaking(); setSpeaking(false); return; }
    const main = document.querySelector("main") || document.querySelector(".portalCard") || document.body;
    setSpeaking(true); setOpen(false);
    await speak(main.innerText, lang);
    setSpeaking(false);
  }

  const toggles = [
    ["contrast", "◐", tx(lang, "ניגודיות גבוהה", "High contrast")],
    ["grayscale", "▨", tx(lang, "גווני אפור", "Grayscale")],
    ["links", "🔗", tx(lang, "הדגשת קישורים וכפתורים", "Highlight links and buttons")],
    ["font", "Aa", tx(lang, "גופן קריא", "Readable font")],
    ["spacing", "↕", tx(lang, "ריווח שורות ואותיות", "Line and letter spacing")],
    ["motion", "⏸", tx(lang, "עצירת אנימציות", "Stop animations")],
    ["cursor", "➤", tx(lang, "סמן עכבר גדול", "Big mouse cursor")],
    ["focus", "⬚", tx(lang, "הדגשת מיקוד מקלדת", "Strong keyboard focus")],
  ];
  const label = tx(lang, "תפריט נגישות", "Accessibility menu");
  return <>
    <button type="button" className={"a11yFab" + (aboveNav ? " aboveNav" : "") + (dir === "ltr" ? " ltrSide" : "") + (isChanged(s) ? " active" : "")} aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(o => !o)}>
      <AccessIcon/>
    </button>
    {speaking && <button type="button" className={"a11yStopReading" + (aboveNav ? " aboveNav" : "") + (dir === "ltr" ? " ltrSide" : "")} onClick={readScreen}>⏹ {tx(lang, "עצירת ההקראה", "Stop reading")}</button>}
    {open && createPortal(<div className="a11yOverlay" dir={dir} role="presentation" onClick={() => setOpen(false)}>
      <section className="a11yPanel" ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="a11y-title" onClick={e => e.stopPropagation()}>
        <header><AccessIcon size={28}/><h3 id="a11y-title">{label}</h3><button type="button" className="a11yClose" aria-label={tx(lang, "סגירה", "Close")} onClick={() => setOpen(false)}>×</button></header>
        <div className="a11yTextSize" role="group" aria-label={tx(lang, "גודל הטקסט", "Text size")}>
          <span>{tx(lang, "גודל הטקסט", "Text size")}</span>
          <button type="button" aria-label={tx(lang, "הקטנת טקסט", "Smaller text")} disabled={s.text <= 0} onClick={() => update({ text: s.text - 1 })}>A−</button>
          <b aria-live="polite">{Math.round(TEXT_STEPS[s.text] * 100)}%</b>
          <button type="button" aria-label={tx(lang, "הגדלת טקסט", "Bigger text")} disabled={s.text >= TEXT_STEPS.length - 1} onClick={() => update({ text: s.text + 1 })}>A+</button>
        </div>
        {speechAvailable() && <div className="a11yRead">
          <button type="button" aria-pressed={s.read} className={s.read ? "on" : ""} onClick={() => update({ read: !s.read })}><span aria-hidden="true">🔊</span>{tx(lang, "הקראה בלחיצה על שורה", "Tap a line to hear it")}</button>
          <button type="button" onClick={readScreen}><span aria-hidden="true">📢</span>{speaking ? tx(lang, "עצירת ההקראה", "Stop reading") : tx(lang, "הקראת המסך", "Read the screen")}</button>
        </div>}
        <div className="a11yGrid">{toggles.map(([k, icon, text]) => <button key={k} type="button" aria-pressed={!!s[k]} className={s[k] ? "on" : ""} onClick={() => update({ [k]: !s[k] })}><span aria-hidden="true">{icon}</span>{text}</button>)}</div>
        <footer>
          <button type="button" disabled={!isChanged(s)} onClick={() => { stopSpeaking(); setSpeaking(false); update({ ...DEFAULTS }); }}>{tx(lang, "איפוס הגדרות", "Reset settings")}</button>
          <a href={`/accessibility?lang=${lang}`} target="_blank" rel="noopener">{tx(lang, "הצהרת נגישות", "Accessibility statement")}</a>
        </footer>
        <small className="a11yNote">{txf(lang, "ההגדרות נשמרות במכשיר הזה. גם קורא המסך והגדלת הטקסט של הטלפון עובדים ב-{0}.", "Settings are kept on this device. Your phone's screen reader and text size work in {0} too.", "Morivo")}</small>
      </section>
    </div>, document.body)}
  </>;
}
