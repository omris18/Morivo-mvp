"use client";
// Contact (/site/contact): the message reaches the master inbox (functions/feedback.js,
// kind "contact"), like reports from the app's ⚠ button - no mailbox needed yet.
import { useState } from "react";
import SiteShell, { Reveal, useSite } from "../_components/SiteShell";
import { reportContext, submitFeedbackRemote } from "../../../lib/feedback";

const CONTACT = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";

function Contact() {
  const { t, lang } = useSite();
  const c = t.contact;
  const [form, setForm] = useState({ name: "", email: "", topic: c.topics[0], message: "" });
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  async function send(e) {
    e.preventDefault();
    if (state === "sending") return;
    if (!form.name.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim()) || form.message.trim().length < 3) { setError(c.required); return; }
    setError(""); setState("sending");
    try {
      await submitFeedbackRemote({ kind: "contact", text: `[${form.topic}] ${form.name.trim()}\n\n${form.message.trim()}`, wantsReply: true, contact: form.email.trim(), context: reportContext({ view: "site-contact", lang }) });
      setState("sent");
    } catch { setState("idle"); setError(c.error); }
  }
  return <>
    <section className="siteHero compact"><Reveal className="siteHeroText center"><h1>{c.title}</h1><p className="siteLead">{c.sub}</p></Reveal></section>
    <section className="siteContact">
      <Reveal className="siteContactCard">
        {state === "sent" ? <p className="siteSent" role="status">✓ {c.sent}</p> : <form onSubmit={send} noValidate>
          <label>{c.name}<input value={form.name} onChange={set("name")} autoComplete="name" maxLength={80} required/></label>
          <label>{c.email}<input type="email" dir="ltr" value={form.email} onChange={set("email")} autoComplete="email" maxLength={120} required/></label>
          <label>{c.topic}<select value={form.topic} onChange={set("topic")}>{c.topics.map(x => <option key={x}>{x}</option>)}</select></label>
          <label>{c.message}<textarea rows={6} value={form.message} onChange={set("message")} maxLength={1800} required/></label>
          {error && <p className="siteFormError" role="alert">{error}</p>}
          <button type="submit" className="siteBtn primary" disabled={state === "sending"}>{state === "sending" ? c.sending : c.send}</button>
          <small>{c.privacy} <a href={`/privacy?lang=${lang}`}>{t.footer.privacy}</a></small>
        </form>}
      </Reveal>
      <Reveal delay={120} className="siteContactSide">
        {CONTACT && <p>{c.direct} <a href={`mailto:${CONTACT}`} dir="ltr">{CONTACT}</a></p>}
        <p>{c.inApp}</p>
      </Reveal>
    </section>
  </>;
}

export default function ContactPage() { return <SiteShell><Contact/></SiteShell>; }
