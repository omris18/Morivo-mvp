"use client";
// The organizer area needs an account (email and password, Google or Apple): without one, this
// screen is all there is - no dashboard, no AI creator, not even its first step. The server
// refuses the same things to anonymous callers (functions/masterAccess.js isAccount, the AI
// quotas, firestore.rules hasAccount), so this screen is the friendly face of a real rule.
// Participants never need an account: a join link opens the experience directly, and "Join with
// a code" here leads to the same join screen.
import Account from "./Account";
import LangSwitcher from "./LangSwitcher";
import StoreBadges from "./StoreBadges";
import FirebaseStatus from "./FirebaseStatus";
import { tx } from "../lib/i18n";
import { websiteUrl } from "../lib/publicUrl";

export default function SignInGate({ user, t, lang, dir, country, selectLang, onJoin }) {
  return <div className="signInGate" dir={dir}>
    <div className="signInGateTop">
      <LangSwitcher country={country} selectLang={selectLang} label={tx(lang, "שינוי שפה", "Change language")}/>
    </div>
    <main className="signInGateMain">
      <header className="signInGateBrand">
        <img src="/morivo-icon.svg" alt="" width="52" height="52"/>
        <div><h1>Morivo</h1><p>{tx(lang, "כדי ליצור ולנהל חוויות צריך חשבון. ההרשמה חינמית.", "Creating and managing experiences needs an account. Signing up is free.")}</p></div>
      </header>
      <Account user={user} t={t} lang={lang} gate/>
      <section className="signInGateJoin">
        <p>{tx(lang, "הוזמנתם לחוויה? אין צורך בחשבון.", "Invited to an experience? You don't need an account.")}</p>
        <button type="button" onClick={onJoin}>{tx(lang, "הצטרפות עם קוד", "Join with a code")}</button>
      </section>
      <nav className="signInGateLinks" aria-label={tx(lang, "מידע משפטי", "Legal")}>
        <a href={`/privacy?lang=${lang}`} target="_blank" rel="noopener">{tx(lang, "פרטיות", "Privacy")}</a>
        <a href={`/terms?lang=${lang}`} target="_blank" rel="noopener">{tx(lang, "תנאי שימוש", "Terms")}</a>
        <a href={`/accessibility?lang=${lang}`} target="_blank" rel="noopener">{tx(lang, "נגישות", "Accessibility")}</a>
        <a href={websiteUrl()} target="_blank" rel="noopener">🌐 {tx(lang, "האתר של Morivo", "Morivo website")}</a>
      </nav>
      <StoreBadges lang={lang}/>
      <FirebaseStatus t={t}/>
    </main>
  </div>;
}
