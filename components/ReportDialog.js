"use client";
// Report a photo, an answer or a participant (functions/reportContent.js), and optionally hide
// that participant's content on this device (lib/blocks.js). askReport() resolves the choices,
// or null if the person cancelled.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { tx } from "../lib/i18n";

export const REPORT_REASONS = lang => [
  ["inappropriate", tx(lang, "תוכן לא הולם או מיני", "Inappropriate or sexual content")],
  ["harassment", tx(lang, "הטרדה, פגיעה או שנאה", "Harassment, bullying or hate")],
  ["privacy", tx(lang, "מופיעים בו אני או הילד שלי בלי הסכמה", "It shows me or my child without consent")],
  ["dangerous", tx(lang, "מסוכן או לא בטוח", "Dangerous or unsafe")],
  ["other", tx(lang, "סיבה אחרת", "Something else")],
];

function Dialog({ lang, dir, title, targets, canBlock, onDone }) {
  const [reason, setReason] = useState(""), [note, setNote] = useState(""), [block, setBlock] = useState(false);
  const [target, setTarget] = useState(targets?.[0]?.id || "");
  useEffect(() => { const k = e => { if (e.key === "Escape") onDone(null); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onDone]);
  const ready = reason && (!targets || target);
  return <div className="consentOverlay" dir={dir} role="presentation" onClick={() => onDone(null)}>
    <form className="consentCard reportCard" role="dialog" aria-modal="true" aria-labelledby="report-title" onClick={e => e.stopPropagation()}
      onSubmit={e => { e.preventDefault(); if (ready) onDone({ reason, note: note.trim(), block, targetId: target || null }); }}>
      <h3 id="report-title">{title}</h3>
      {targets && <label className="reportField">{tx(lang, "על מי?", "Who is it about?")}
        <select value={target} onChange={e => setTarget(e.target.value)}>{targets.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
      <fieldset className="reportReasons"><legend>{tx(lang, "מה הבעיה?", "What's wrong?")}</legend>
        {REPORT_REASONS(lang).map(([id, label]) => <label key={id}><input type="radio" name="reason" value={id} checked={reason === id} onChange={() => setReason(id)} />{label}</label>)}
      </fieldset>
      <label className="reportField">{tx(lang, "פרטים נוספים (רשות)", "More details (optional)")}
        <textarea rows={3} maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>
      {canBlock && <label className="reportBlock"><input type="checkbox" checked={block} onChange={e => setBlock(e.target.checked)} />{tx(lang, "להסתיר אצלי את התמונות והתשובות של המשתתף הזה", "Hide this participant's photos and answers for me")}</label>}
      <p className="reportHint">{tx(lang, "הדיווח עובר למארגן ול-Morivo, ואדם יבדוק אותו. המשתתף לא יודע מי דיווח.", "The report goes to the organizer and to Morivo, and a person reviews it. The participant isn't told who reported.")}</p>
      <div className="consentActions">
        <button type="button" onClick={() => onDone(null)}>{tx(lang, "ביטול", "Cancel")}</button>
        <button type="submit" className="primary" disabled={!ready}>{tx(lang, "שליחת דיווח", "Send report")}</button>
      </div>
    </form>
  </div>;
}

export function askReport({ lang, dir = "rtl", title, targets = null, canBlock = true }) {
  if (typeof document === "undefined") return Promise.resolve(null);
  return new Promise(resolve => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = v => { root.unmount(); host.remove(); resolve(v); };
    root.render(<Dialog lang={lang} dir={dir} title={title} targets={targets} canBlock={canBlock} onDone={done} />);
  });
}
