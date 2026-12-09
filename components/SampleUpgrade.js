"use client";
// The free sample's two screens-parts (functions/plans.js): what the full version adds - named,
// never shown - and the upgrade panel in Studio that unlocks the whole experience.
import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { tx, txf } from "../lib/i18n";
import { showToast } from "../lib/toast";
import { completeExperienceRemote } from "../lib/morivoData";
import { buyTier, storePrices } from "../lib/storePurchase";
import { PAYMENTS_LIVE, SAMPLE_MISSION_LIMIT, MAX_TRIP_DAYS, MAX_PARTICIPANTS, TIERS, tierFor, participantsOf, formatPrice } from "../lib/plans";

// What the full version adds - what each feature gives, never its content, so nothing can be
// copied from the sample.
export function LockedFeatures({ lang, lockedParts = 0, multiDay = false }) {
  const items = [
    ["🗺️", txf(lang, "תכנון מלא של עד {0} ימים", "A full plan of up to {0} days", MAX_TRIP_DAYS),
      lockedParts > 0
        ? (multiDay ? txf(lang, "יום אחר יום, עם משימות לכל עצירה. עוד {0} ימים בטיול שלכם מחכים לתכנון.", "Day by day, with missions at every stop. {0} more days of your trip are waiting to be planned.", lockedParts)
          : txf(lang, "כל המסלול, עם משימות לכל עצירה. עוד {0} חלקים מחכים לתכנון.", "The whole journey, with missions at every stop. {0} more parts are waiting to be planned.", lockedParts))
        : tx(lang, "יום אחר יום, עם משימות שנכתבו במיוחד לכל עצירה.", "Day by day, with missions written for every stop.")],
    ["🏨", tx(lang, "המלצות לינה ואטרקציות", "Places to stay and attractions"),
      tx(lang, "מלונות ואטרקציות שנבחרו לפי הרכב המשפחה, תחומי העניין וגילאי הילדים, עם קישור ישיר להזמנה.", "Hotels and attractions picked for your family's make-up, interests and children's ages, with a direct booking link.")],
    ["👪", txf(lang, "עד {0} משתתפים, גם כמה משפחות", "Up to {0} participants, even several families", MAX_PARTICIPANTS),
      tx(lang, "לכל משפחה קישור הצטרפות וספר זיכרונות משלה. כל אחד מצטרף מהטלפון, בלי הרשמה.", "Each family gets its own join link and memory book. Everyone joins from their phone, no sign-up.")],
    ["✈️", tx(lang, "מספרי טיסות והתראות", "Flight numbers and alerts"),
      tx(lang, "מכניסים את הטיסות, והמארגן מקבל עדכון יום לפני הטיסה ובכל שינוי בשער או בזמנים.", "Add your flights and the organizer is updated the day before and on every gate or time change.")],
    ["🎨", tx(lang, "איור אישי של הטיול", "Your trip, illustrated"),
      tx(lang, "ציור שנוצר במיוחד מתוך הסיפור שלכם, ומלווה את המפה ואת הספר.", "A drawing made from your own story, on your map and in your book.")],
    ["🧩", tx(lang, "פאזל משפחתי מאויר של 8 חלקים", "An illustrated 8-piece family puzzle"),
      tx(lang, "התמונה המשפחתית שלכם הופכת לאיור, וכל כמה משימות נחשף עוד חלק, עד התמונה המלאה בסוף הטיול.", "Your family photo becomes an illustration, and every few missions reveal another piece until the whole picture at the end.")],
    ["📖", tx(lang, "ספר זיכרונות מעוצב אישית", "A personally designed memory book"),
      tx(lang, "כל התמונות, הסרטונים והמילים של כולם נאספים לבד לספר מעוצב, בלי לבחור ולסדר.", "Everyone's photos, videos and words gather by themselves into a designed book, no sorting needed.")],
    ["✍️", tx(lang, "עריכת הספר המשפחתי בסוף הטיול", "Editing your family book after the trip"),
      tx(lang, "בוחרים תמונות, משנים כיתובים ועיצוב, ו-AI כותב את הסיפור של הטיול במילים שלכם.", "Pick photos, change captions and design, and AI writes the story of your trip in your own words.")],
    ["💾", tx(lang, "זיכרון שנשאר לשנים", "A keepsake for years"),
      tx(lang, "הספר נשמר באתר, אפשר לשתף אותו בקישור עם כל המשפחה ולהוריד PDF להדפסה.", "The book stays on the site, can be shared with the whole family by link and downloaded as a PDF to print.")],
    ["📲", tx(lang, "פרסום וניהול בזמן אמת", "Publishing and live control"),
      tx(lang, "קוד הצטרפות ו-QR, ומעקב חי אחרי ההתקדמות של כולם.", "A join code and QR, and live progress for everyone.")],
  ];
  return <div className="sampleLocks">
    <div className="tag">{tx(lang, "מה מקבלים בגרסה המלאה", "What the full version gives you")}</div>
    <ul>{items.map(([icon, title, desc]) => <li key={icon}><span aria-hidden="true">{icon}</span><div><b>{title}</b><small>{desc}</small></div></li>)}</ul>
  </div>;
}

// Shown at the top of Studio while the experience is a free sample.
export function SampleUpgradePanel({ experience, lang }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const tier = tierFor(experience), people = participantsOf(experience);
  const paid = !!experience.paid;

  const native = Capacitor.isNativePlatform();
  // In the apps, the store's own price in the buyer's currency (falls back to the shekel price).
  const [prices, setPrices] = useState({});
  useEffect(() => { if (PAYMENTS_LIVE && native && !paid) storePrices().then(setPrices); }, [native, paid]);
  const priceOf = t => prices[t.id] || formatPrice(t, lang);
  async function unlock() {
    if (busy) return;
    setError("");
    if (PAYMENTS_LIVE && !paid) {
      // Purchases happen only in the apps (App Store / Google Play purchase of tier.productId,
      // lib/storePurchase.js); the website does not sell.
      if (!native) {
        showToast(tx(lang, "הרכישה מתבצעת באפליקציית Morivo בטלפון. התחברו שם עם אותו חשבון, והחוויה תחכה לכם.", "Purchases are made in the Morivo app on your phone. Sign in there with the same account and your experience will be waiting."));
        return;
      }
      setBusy(true);
      try {
        await buyTier(experience.id, tier);
      } catch (e) {
        setBusy(false);
        if (e?.cancelled) return;
        setError(e?.code === "functions/failed-precondition" && /switched on/i.test(e?.message || "")
          ? tx(lang, "התשלום יחובר בקרוב.", "Payment is being connected - coming soon.")
          : e?.code === "functions/already-exists"
            ? tx(lang, "הרכישה הזו כבר שימשה לחוויה אחרת.", "This purchase was already used for another experience.")
            : tx(lang, "התשלום לא הושלם. אם חויבתם, הוא יושלם אוטומטית בפתיחה הבאה של האפליקציה.", "The payment didn't complete. If you were charged, it will complete automatically the next time you open the app."));
        return;
      }
    }
    setBusy(true);
    try {
      await completeExperienceRemote(experience.id);
      showToast(tx(lang, "החוויה המלאה מוכנה. אפשר לעבור עליה ולפרסם.", "Your full experience is ready. Review it and publish."), "success");
    } catch (e) {
      setError(e?.code === "functions/aborted"
        ? tx(lang, "החוויה המלאה כבר נבנית. חכו רגע, היא תופיע כאן לבד.", "The full experience is already being built - it will appear here by itself.")
        : tx(lang, "לא הצלחנו לבנות את החוויה המלאה. נסו שוב בעוד רגע.", "Could not build the full experience. Please try again in a moment."));
    } finally { setBusy(false); }
  }

  return <section className="sampleUpgrade" id="sample-upgrade" aria-live="polite">
    <div className="sampleUpgradeHead">
      <span className="sampleBadge">{tx(lang, "חוויה לדוגמה", "Sample experience")}</span>
      <h3>{tx(lang, "זו משימה לדוגמה מתוך החוויה שלכם", "This is an example mission from your experience")}</h3>
      <p>{tx(lang, "אפשר לערוך אותה ולראות איך זה ייראה למשתתפים. בשדרוג, Morivo בונה את כל המשימות והמסלול, ואפשר לפרסם מיד.", "Edit it and preview what participants will see. Upgrade and Morivo builds every mission and the whole route, ready to publish.")}</p>
    </div>
    <LockedFeatures lang={lang} lockedParts={experience.sampleLockedParts || 0} multiDay={!!experience.aiRequest?.multiDay}/>
    <div className="sampleTier">
      <div>
        <b>{txf(lang, "עד {0} משתתפים", "Up to {0} participants", tier.maxParticipants)}</b>
        <span>{txf(lang, "לפי {0} משתתפים בחוויה · תשלום חד-פעמי", "Based on {0} participants · one-time payment", people)}</span>
      </div>
      <strong>{priceOf(tier)}</strong>
    </div>
    <details className="sampleTiers">
      <summary>{tx(lang, "מחירים לפי גודל הקבוצה", "Prices by group size")}</summary>
      <ul>{TIERS.map(t => <li key={t.id} className={t.id === tier.id ? "current" : ""}><span>{txf(lang, "עד {0} משתתפים", "Up to {0} participants", t.maxParticipants)}</span><b>{priceOf(t)}</b></li>)}</ul>
    </details>
    {busy
      ? <p className="sampleBuilding"><i aria-hidden="true"></i>{tx(lang, "בונים את כל החוויה... זה יכול לקחת כמה דקות. אפשר להישאר כאן.", "Building the whole experience... this can take a few minutes. You can stay here.")}</p>
      : <button type="button" className="primary sampleUpgradeBtn" onClick={unlock}>
          {paid ? tx(lang, "השלמת החוויה המלאה", "Complete the full experience") : txf(lang, "שדרוג והמשך לפרסום · {0}", "Upgrade and publish · {0}", priceOf(tier))}
        </button>}
    {error && <p className="guidanceError" role="alert">⚠ {error}</p>}
    <small>
      {tx(lang, "המשימה לדוגמה תוחלף בחוויה המלאה.", "The example mission is replaced by the full experience.")}
      {" "}{!PAYMENTS_LIVE && tx(lang, "תצוגה מקדימה: התשלום עוד לא פעיל, והשדרוג חינמי.", "Preview: payment isn't live yet, so upgrading is free.")}
      {PAYMENTS_LIVE && " " + (native ? tx(lang, "התשלום מתבצע דרך החנות.", "Payment goes through the app store.") : tx(lang, "הרכישה מתבצעת באפליקציה בלבד.", "Purchases are made in the app only."))}
    </small>
  </section>;
}
