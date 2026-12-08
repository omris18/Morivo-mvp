"use client";
// The free sample's two screens-parts (functions/plans.js): what the full version adds - named,
// never shown - and the upgrade panel in Studio that unlocks the whole experience.
import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { tx, txf } from "../lib/i18n";
import { showToast } from "../lib/toast";
import { completeExperienceRemote } from "../lib/morivoData";
import { PAYMENTS_LIVE, SAMPLE_MISSION_LIMIT, TIERS, tierFor, participantsOf, formatPrice } from "../lib/plans";

// Only the names of the paid features, so nothing can be copied from the sample.
export function LockedFeatures({ lang, lockedParts = 0, multiDay = false }) {
  const items = [
    lockedParts > 0
      ? (multiDay ? txf(lang, "עוד {0} ימים מתוכננים במלואם", "{0} more days, fully planned", lockedParts) : txf(lang, "עוד {0} חלקים במסלול", "{0} more parts of the journey", lockedParts))
      : tx(lang, "כל המשימות של המסלול", "Every mission of the journey"),
    tx(lang, "המלצות לינה וחיפוש מלונות", "Places to stay and hotel search"),
    tx(lang, "חלוקה לכמה משפחות, לכל אחת קישור וספר משלה", "Several families, each with its own link and book"),
    tx(lang, "איור מצויר של הטיול שלכם", "An illustration drawn for your trip"),
    tx(lang, "פרסום החוויה ושיתוף עם המשתתפים", "Publishing and sharing with your group"),
  ];
  return <div className="sampleLocks">
    <div className="tag">{tx(lang, "בגרסה המלאה", "In the full version")}</div>
    <ul>{items.map(x => <li key={x}><span aria-hidden="true">🔒</span>{x}</li>)}</ul>
  </div>;
}

// Shown at the top of Studio while the experience is a free sample.
export function SampleUpgradePanel({ experience, lang }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tier = tierFor(experience), people = participantsOf(experience);
  const paid = !!experience.paid;

  async function unlock() {
    if (busy) return;
    setError("");
    if (PAYMENTS_LIVE && !paid) {
      // In the apps: App Store / Google Play purchase of tier.productId. On the website: the
      // Israeli payment gateway. Neither is connected yet - see PAYMENTS_SETUP.md.
      showToast(tx(lang, "התשלום יחובר בקרוב.", "Payment is being connected - coming soon."));
      return;
    }
    setBusy(true);
    try {
      await completeExperienceRemote(experience.id);
      showToast(tx(lang, "החוויה המלאה מוכנה. אפשר לעבור עליה ולפרסם.", "Your full experience is ready. Review it and publish."));
    } catch (e) {
      setError(e?.code === "functions/aborted"
        ? tx(lang, "החוויה המלאה כבר נבנית. חכו רגע, היא תופיע כאן לבד.", "The full experience is already being built - it will appear here by itself.")
        : tx(lang, "לא הצלחנו לבנות את החוויה המלאה. נסו שוב בעוד רגע.", "Could not build the full experience. Please try again in a moment."));
    } finally { setBusy(false); }
  }

  const native = Capacitor.isNativePlatform();
  return <section className="sampleUpgrade" id="sample-upgrade" aria-live="polite">
    <div className="sampleUpgradeHead">
      <span className="sampleBadge">{tx(lang, "חוויה לדוגמה", "Sample experience")}</span>
      <h3>{txf(lang, "אלה {0} המשימות הראשונות של החוויה שלכם", "These are the first {0} missions of your experience", SAMPLE_MISSION_LIMIT)}</h3>
      <p>{tx(lang, "אפשר לערוך אותן ולראות איך זה ייראה למשתתפים. בשדרוג, Morivo בונה את כל החוויה ואפשר לפרסם אותה מיד.", "Edit them and preview what participants will see. Upgrade and Morivo builds the whole experience, ready to publish.")}</p>
    </div>
    <LockedFeatures lang={lang}/>
    <div className="sampleTier">
      <div>
        <b>{txf(lang, "עד {0} משתתפים", "Up to {0} participants", tier.maxParticipants)}</b>
        <span>{txf(lang, "לפי {0} משתתפים בחוויה · תשלום חד-פעמי", "Based on {0} participants · one-time payment", people)}</span>
      </div>
      <strong>{formatPrice(tier, lang)}</strong>
    </div>
    <details className="sampleTiers">
      <summary>{tx(lang, "מחירים לפי גודל הקבוצה", "Prices by group size")}</summary>
      <ul>{TIERS.map(t => <li key={t.id} className={t.id === tier.id ? "current" : ""}><span>{txf(lang, "עד {0} משתתפים", "Up to {0} participants", t.maxParticipants)}</span><b>{formatPrice(t, lang)}</b></li>)}</ul>
    </details>
    {busy
      ? <p className="sampleBuilding"><i aria-hidden="true"></i>{tx(lang, "בונים את כל החוויה... זה יכול לקחת כמה דקות. אפשר להישאר כאן.", "Building the whole experience... this can take a few minutes. You can stay here.")}</p>
      : <button type="button" className="primary sampleUpgradeBtn" onClick={unlock}>
          {paid ? tx(lang, "השלמת החוויה המלאה", "Complete the full experience") : txf(lang, "שדרוג והמשך לפרסום · {0}", "Upgrade and publish · {0}", formatPrice(tier, lang))}
        </button>}
    {error && <p className="guidanceError" role="alert">⚠ {error}</p>}
    <small>
      {tx(lang, "המשימות לדוגמה יוחלפו בחוויה המלאה.", "The sample missions are replaced by the full experience.")}
      {" "}{!PAYMENTS_LIVE && tx(lang, "תצוגה מקדימה: התשלום עוד לא פעיל, והשדרוג חינמי.", "Preview: payment isn't live yet, so upgrading is free.")}
      {PAYMENTS_LIVE && native && " " + tx(lang, "התשלום מתבצע דרך החנות.", "Payment goes through the app store.")}
    </small>
  </section>;
}
