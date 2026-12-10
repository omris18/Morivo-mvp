"use client";
// The master console's inbox (functions/feedback.js masterInbox): how the app is used - a few
// numbers from the database itself - what people reported with the ⚠ button, and errors the app
// reported by itself, most recent first. Each report and error can be marked handled.
import { useCallback, useEffect, useState } from "react";
import { masterInboxRemote } from "../lib/feedback";
import { tx, txf } from "../lib/i18n";

const when = (ms, lang) => (ms ? new Date(ms).toLocaleString(lang === "he" ? "he-IL" : "en-GB", { dateStyle: "short", timeStyle: "short" }) : "");

export default function MasterInbox({ lang }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("feedback");
  const [showHandled, setShowHandled] = useState(false);
  const load = useCallback(() => {
    setError("");
    masterInboxRemote().then(setData).catch(() => setError(tx(lang, "לא הצלחנו לטעון את הדיווחים. נסו שוב.", "Could not load the reports. Please try again.")));
  }, [lang]);
  useEffect(() => { load(); }, [load]);

  async function mark(collection, id, status) {
    try { await masterInboxRemote({ action: "resolve", collection, id, status }); load(); }
    catch { setError(tx(lang, "השינוי לא נשמר. נסו שוב.", "Could not save. Please try again.")); }
  }

  const s = data?.stats || {};
  const tiles = [
    [tx(lang, "חוויות שנוצרו", "Experiences created"), s.experiences],
    [tx(lang, "ב-7 הימים האחרונים", "In the last 7 days"), s.experiencesWeek],
    [tx(lang, "ב-30 הימים האחרונים", "In the last 30 days"), s.experiencesMonth],
    [tx(lang, "חוויות לדוגמה", "Sample experiences"), s.samples],
    [tx(lang, "פורסמו (פעילות)", "Published (live)"), s.live],
    [tx(lang, "שולמו", "Paid"), s.paid],
    [tx(lang, "משתתפים שהצטרפו", "Participants joined"), s.participants],
  ];
  const feedback = (data?.feedback || []).filter(f => showHandled || f.status !== "resolved");
  const errors = (data?.errors || []).filter(e => showHandled || e.status !== "resolved");
  const openFeedback = (data?.feedback || []).filter(f => f.status !== "resolved").length;
  const openErrors = (data?.errors || []).filter(e => e.status !== "resolved").length;

  return <section className="masterInbox" aria-label={tx(lang, "מדדים ודיווחים", "Metrics and reports")}>
    <div className="masterInboxHead">
      <h2>📈 {tx(lang, "מדדים ודיווחים", "Metrics and reports")}</h2>
      <button type="button" onClick={load}>{tx(lang, "רענון", "Refresh")}</button>
    </div>
    <div className="masterMetrics">{tiles.map(([label, n]) => <div key={label}><b>{data ? (n ?? "—") : "…"}</b><span>{label}</span></div>)}</div>
    {error && <p className="masterError" role="alert">{error}</p>}
    <div className="masterInboxTabs" role="tablist">
      <button type="button" role="tab" aria-selected={tab === "feedback"} onClick={() => setTab("feedback")}>⚠ {txf(lang, "דיווחי משתמשים ({0})", "User reports ({0})", openFeedback)}</button>
      <button type="button" role="tab" aria-selected={tab === "errors"} onClick={() => setTab("errors")}>🐞 {txf(lang, "תקלות אוטומטיות ({0})", "Automatic errors ({0})", openErrors)}</button>
      <label><input type="checkbox" checked={showHandled} onChange={e => setShowHandled(e.target.checked)}/>{tx(lang, "להציג גם מה שטופל", "Show handled too")}</label>
    </div>
    {tab === "feedback" ? <ul className="masterInboxList">
      {!feedback.length && <li className="empty">{data ? tx(lang, "אין דיווחים פתוחים.", "No open reports.") : tx(lang, "טוענים…", "Loading…")}</li>}
      {feedback.map(f => <li key={f.id} className={f.status === "resolved" ? "handled" : ""}>
        <div>
          <b>{f.kind === "contact" ? "📨 " + tx(lang, "פנייה מהאתר", "Website message") : f.kind === "idea" ? "💡 " + tx(lang, "הצעה", "Idea") : "⚠ " + tx(lang, "תקלה", "Problem")}</b>
          <small>{when(f.createdAt, lang)} · {f.context?.view || "—"} · v{f.context?.appVersion || "?"} · {f.context?.platform}{f.context?.screen ? " · " + f.context.screen : ""}</small>
          <p dir="auto">{f.text}</p>
          {f.contact && <small>✉️ <a href={"mailto:" + f.contact}>{f.contact}</a></small>}
          {f.context?.recentErrors?.length > 0 && <small className="masterInboxErr">{f.context.recentErrors.join(" | ")}</small>}
          {f.imageUrl && <a href={f.imageUrl} target="_blank" rel="noopener noreferrer"><img src={f.imageUrl} alt={tx(lang, "צילום מסך", "Screenshot")}/></a>}
        </div>
        <button type="button" onClick={() => mark("feedback", f.id, f.status === "resolved" ? "open" : "resolved")}>{f.status === "resolved" ? tx(lang, "פתיחה מחדש", "Reopen") : tx(lang, "טופל", "Handled")}</button>
      </li>)}
    </ul> : <ul className="masterInboxList">
      {!errors.length && <li className="empty">{data ? tx(lang, "אין תקלות פתוחות.", "No open errors.") : tx(lang, "טוענים…", "Loading…")}</li>}
      {errors.map(e => <li key={e.id} className={e.status === "resolved" ? "handled" : ""}>
        <div>
          <b dir="ltr">{e.message}</b>
          <small>{txf(lang, "{0} פעמים", "{0} times", e.count || 1)} · v{e.appVersion} · {e.platform} · {e.lastView || "—"} · {when(e.lastAt, lang)}</small>
          {e.stack && <details><summary>{tx(lang, "פרטים טכניים", "Technical details")}</summary><pre dir="ltr">{e.source ? e.source + "\n" : ""}{e.stack}</pre></details>}
        </div>
        <button type="button" onClick={() => mark("errors", e.id, e.status === "resolved" ? "open" : "resolved")}>{e.status === "resolved" ? tx(lang, "פתיחה מחדש", "Reopen") : tx(lang, "טופל", "Handled")}</button>
      </li>)}
    </ul>}
  </section>;
}
