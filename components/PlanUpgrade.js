"use client";
// Moving a paid experience to a bigger size when more people join (functions/plans.js UPGRADES):
// the organizer pays only the difference from what was already paid. Bought in the apps only, like
// the sizes themselves (lib/storePurchase.js); on the website it explains where to do it.
import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { tx, txf } from "../lib/i18n";
import { showToast } from "../lib/toast";
import { PAYMENTS_LIVE, formatPrice, paidTier, samplePreviewOn, tierFor, UPGRADES } from "../lib/plans";
import { buyUpgrade, storePrices } from "../lib/storePurchase";

export default function PlanUpgrade({ experience, lang, full = false }) {
  const native = Capacitor.isNativePlatform();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const [prices, setPrices] = useState({});
  const [preview, setPreview] = useState(false);
  useEffect(() => { setPreview(!PAYMENTS_LIVE && samplePreviewOn()); }, []);
  // Live: the size actually paid for. Preview (?sample=1, before payments): the group's size, to see it.
  const current = paidTier(experience) || (preview ? tierFor(experience) : null);
  const options = current ? UPGRADES.filter(u => u.from === current.id) : [];
  useEffect(() => { if (open && native && PAYMENTS_LIVE) storePrices().then(setPrices); }, [open, native]);
  if (!options.length || (!PAYMENTS_LIVE && !preview)) return null;
  const sizeLabel = n => txf(lang, "עד {0} משתתפים", "Up to {0} participants", n);

  async function upgrade(u) {
    if (busy) return;
    if (!native) { showToast(tx(lang, "השדרוג מתבצע באפליקציית Morivo בטלפון. התחברו שם עם אותו חשבון.", "Upgrades are made in the Morivo app on your phone. Sign in there with the same account.")); return; }
    if (!PAYMENTS_LIVE) { showToast(tx(lang, "התשלום יחובר בקרוב.", "Payment is being connected - coming soon.")); return; }
    setBusy(u.id);
    try {
      await buyUpgrade(experience.id, u);
      showToast(txf(lang, "החבילה שודרגה: עכשיו עד {0} משתתפים.", "Upgraded: now up to {0} participants.", u.maxParticipants), "success");
      setOpen(false);
    } catch (e) {
      if (!e?.cancelled) showToast(tx(lang, "השדרוג לא הושלם. אם חויבתם, הוא יושלם אוטומטית בפתיחה הבאה של האפליקציה.", "The upgrade didn't complete. If you were charged, it will complete automatically the next time you open the app."));
    } finally { setBusy(null); }
  }

  return <div className={"planUpgrade" + (full ? " full" : "")}>
    {full && <p className="planUpgradeFull">{tx(lang, "כל המקומות בחבילה תפוסים. כדי לצרף עוד משתתפים, שדרגו לחבילה גדולה יותר.", "All places in your package are taken. To add more participants, move up to a bigger package.")}</p>}
    <button type="button" className={full ? "primary" : ""} aria-expanded={open} onClick={() => setOpen(o => !o)}>⬆️ {tx(lang, "שדרוג חבילה", "Upgrade package")}</button>
    {open && <div className="planUpgradeOptions">
      <p>{txf(lang, "החבילה שלכם: {0}. משלמים רק את ההפרש ממה שכבר שולם.", "Your package: {0}. You pay only the difference from what you already paid.", sizeLabel(current.maxParticipants))}</p>
      {options.map(u => <div className="planUpgradeRow" key={u.id}>
        <div><b>{sizeLabel(u.maxParticipants)}</b><small>{txf(lang, "תוספת {0}", "Add {0}", prices[u.id] || formatPrice(u, lang))}</small></div>
        <button type="button" className="primary" disabled={!!busy} onClick={() => upgrade(u)}>{busy === u.id ? tx(lang, "רגע...", "One moment...") : tx(lang, "שדרוג", "Upgrade")}</button>
      </div>)}
      {!native && <small className="planUpgradeNote">{tx(lang, "השדרוג מתבצע באפליקציה בלבד, דרך App Store או Google Play.", "Upgrades are made in the app only, through the App Store or Google Play.")}</small>}
    </div>}
  </div>;
}
