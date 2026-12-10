"use client";
// Moving a paid experience to a bigger size when more people join (functions/plans.js UPGRADES):
// the organizer pays only the difference from what was already paid. Bought in the apps only, like
// the sizes themselves (lib/storePurchase.js); on the website it explains where to do it.
// Two ways in: next to "places in use" in the management screen (PlanUpgrade), and a button in
// the top bar, next to the account, that stays on screen while scrolling (UpgradeTopButton).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Capacitor } from "@capacitor/core";
import { tx, txf } from "../lib/i18n";
import { showToast } from "../lib/toast";
import { PAYMENTS_LIVE, formatPrice, paidTier, samplePreviewOn, tierFor, UPGRADES } from "../lib/plans";
import { buyUpgrade, storePrices } from "../lib/storePurchase";

// The current size and the bigger ones on offer. Live: the size actually paid for. Preview
// (?sample=1, before payments): the group's own size, to see how it looks.
function useUpgradeOptions(experience) {
  const [preview, setPreview] = useState(false);
  useEffect(() => { setPreview(!PAYMENTS_LIVE && samplePreviewOn()); }, []);
  const current = experience?.id ? (paidTier(experience) || (preview ? tierFor(experience) : null)) : null;
  const options = current && (PAYMENTS_LIVE || preview) ? UPGRADES.filter(u => u.from === current.id) : [];
  return { current, options };
}

function UpgradeOptions({ experience, lang, current, options, onDone }) {
  const native = Capacitor.isNativePlatform();
  const [busy, setBusy] = useState(null);
  const [prices, setPrices] = useState({});
  useEffect(() => { if (native && PAYMENTS_LIVE) storePrices().then(setPrices); }, [native]);
  const sizeLabel = n => txf(lang, "עד {0} משתתפים", "Up to {0} participants", n);
  async function upgrade(u) {
    if (busy) return;
    if (!native) { showToast(tx(lang, "השדרוג מתבצע באפליקציית Morivo בטלפון. התחברו שם עם אותו חשבון.", "Upgrades are made in the Morivo app on your phone. Sign in there with the same account.")); return; }
    if (!PAYMENTS_LIVE) { showToast(tx(lang, "התשלום יחובר בקרוב.", "Payment is being connected - coming soon.")); return; }
    setBusy(u.id);
    try {
      await buyUpgrade(experience.id, u);
      showToast(txf(lang, "החבילה שודרגה: עכשיו עד {0} משתתפים.", "Upgraded: now up to {0} participants.", u.maxParticipants), "success");
      onDone?.();
    } catch (e) {
      if (!e?.cancelled) showToast(tx(lang, "השדרוג לא הושלם. אם חויבתם, הוא יושלם אוטומטית בפתיחה הבאה של האפליקציה.", "The upgrade didn't complete. If you were charged, it will complete automatically the next time you open the app."));
    } finally { setBusy(null); }
  }
  return <div className="planUpgradeOptions">
    <p>{txf(lang, "החבילה שלכם: {0}. משלמים רק את ההפרש ממה שכבר שולם.", "Your package: {0}. You pay only the difference from what you already paid.", sizeLabel(current.maxParticipants))}</p>
    {options.map(u => <div className="planUpgradeRow" key={u.id}>
      <div><b>{sizeLabel(u.maxParticipants)}</b><small>{txf(lang, "תוספת {0}", "Add {0}", prices[u.id] || formatPrice(u, lang))}</small></div>
      <button type="button" className="primary" disabled={!!busy} onClick={() => upgrade(u)}>{busy === u.id ? tx(lang, "רגע...", "One moment...") : tx(lang, "שדרוג", "Upgrade")}</button>
    </div>)}
    {!native && <small className="planUpgradeNote">{tx(lang, "השדרוג מתבצע באפליקציה בלבד, דרך App Store או Google Play.", "Upgrades are made in the app only, through the App Store or Google Play.")}</small>}
  </div>;
}

export default function PlanUpgrade({ experience, lang, full = false }) {
  const [open, setOpen] = useState(false);
  const { current, options } = useUpgradeOptions(experience);
  if (!options.length) return null;
  return <div className={"planUpgrade" + (full ? " full" : "")}>
    {full && <p className="planUpgradeFull">{tx(lang, "כל המקומות בחבילה תפוסים. כדי לצרף עוד משתתפים, שדרגו לחבילה גדולה יותר.", "All places in your package are taken. To add more participants, move up to a bigger package.")}</p>}
    <button type="button" className={full ? "primary" : ""} aria-expanded={open} onClick={() => setOpen(o => !o)}>⬆️ {tx(lang, "שדרוג חבילה", "Upgrade package")}</button>
    {open && <UpgradeOptions experience={experience} lang={lang} current={current} options={options} onDone={() => setOpen(false)}/>}
  </div>;
}

// In the top bar next to the account; once the top bar scrolls away, the same button floats at
// the top of the screen so the offer stays in view. Opens the options in a dialog.
export function UpgradeTopButton({ experience, lang, dir }) {
  const { current, options } = useUpgradeOptions(experience);
  const [open, setOpen] = useState(false);
  const [floating, setFloating] = useState(false);
  const anchor = useRef(null);
  useEffect(() => {
    const el = anchor.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setFloating(!e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [options.length]);
  useEffect(() => {
    if (!open) return;
    const onKey = e => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!options.length) return null;
  const label = tx(lang, "שדרוג חבילה", "Upgrade package");
  const button = extra => <button type="button" className={"upgradeTopBtn " + extra} aria-haspopup="dialog" onClick={() => setOpen(true)}>
    <span aria-hidden="true">⬆️</span>{label}<small>{txf(lang, "עד {0}", "up to {0}", current.maxParticipants)} → {options[options.length - 1].maxParticipants}</small>
  </button>;
  return <>
    <span ref={anchor} className="upgradeTopAnchor">{button("inline")}</span>
    {floating && typeof document !== "undefined" && createPortal(<div className="upgradeTopFloat" dir={dir}>{button("floating")}</div>, document.body)}
    {open && typeof document !== "undefined" && createPortal(<div className="consentOverlay" dir={dir} role="presentation" onClick={() => setOpen(false)}>
      <div className="consentCard upgradeDialog" role="dialog" aria-modal="true" aria-labelledby="upgrade-title" onClick={e => e.stopPropagation()}>
        <div className="upgradeDialogHead"><h3 id="upgrade-title">⬆️ {label}</h3><button type="button" className="feedbackClose" aria-label={tx(lang, "סגירה", "Close")} onClick={() => setOpen(false)}>×</button></div>
        <p className="upgradeDialogLead">{tx(lang, "מצטרפים עוד אנשים? עוברים לחבילה גדולה יותר, וכל המשתתפים החדשים נכנסים מיד.", "More people joining? Move up to a bigger package and everyone new can join right away.")}</p>
        <UpgradeOptions experience={experience} lang={lang} current={current} options={options} onDone={() => setOpen(false)}/>
      </div>
    </div>, document.body)}
  </>;
}
