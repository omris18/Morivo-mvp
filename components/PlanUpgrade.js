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
import { PAYMENTS_LIVE, formatPrice, paidTier, samplePreviewOn, tierFor, TIERS, UPGRADES } from "../lib/plans";
import { buyUpgrade, storePrices } from "../lib/storePurchase";

// The current size and the bigger ones on offer. Live: the size actually paid for. Preview
// (?sample=1, before payments): the group's own size, to see how it looks.
// Live, an upgrade updates the experience on the server and every screen follows it. In the
// preview nothing is bought, so the size "bought" in the preview is kept on this device and the
// buttons follow that instead.
const previewKey = id => `morivo_preview_tier_${id}`;
function readPreviewTier(id) { try { return localStorage.getItem(previewKey(id)); } catch { return null; } }
function savePreviewTier(id, tierId) {
  try { localStorage.setItem(previewKey(id), tierId); } catch {}
  window.dispatchEvent(new Event("morivo:previewUpgrade"));
}

function useUpgradeOptions(experience) {
  const [preview, setPreview] = useState(false);
  const [previewTier, setPreviewTier] = useState(null);
  useEffect(() => { setPreview(!PAYMENTS_LIVE && samplePreviewOn()); }, []);
  useEffect(() => {
    if (!experience?.id) return;
    const sync = () => setPreviewTier(readPreviewTier(experience.id));
    sync();
    window.addEventListener("morivo:previewUpgrade", sync);
    return () => window.removeEventListener("morivo:previewUpgrade", sync);
  }, [experience?.id]);
  const real = experience?.id ? (paidTier(experience) || (preview ? tierFor(experience) : null)) : null;
  const bought = preview ? TIERS.find(t => t.id === previewTier) : null;
  const current = bought && real && bought.maxParticipants > real.maxParticipants ? bought : real;
  const options = current && (PAYMENTS_LIVE || preview) ? UPGRADES.filter(u => u.from === current.id) : [];
  return { current, options };
}

// Preview only (?sample=1, before payments): what buying looks like - a store-style confirmation,
// then the result - without charging anyone or changing the experience.
function PreviewPurchase({ lang, dir, upgrade, price, experienceId, onClose }) {
  const [step, setStep] = useState("confirm");
  const store = typeof navigator !== "undefined" && /iPhone|iPad|Mac/i.test(navigator.userAgent) ? "App Store" : "Google Play";
  return createPortal(<div className="consentOverlay previewBuyOverlay" dir={dir} role="presentation" onClick={() => step !== "paying" && onClose()}>
    <div className="previewBuySheet" role="dialog" aria-modal="true" aria-labelledby="preview-buy-title" onClick={e => e.stopPropagation()}>
      <p className="previewBuyBadge">{tx(lang, "תצוגה מקדימה · אין חיוב", "Preview · no charge")}</p>
      {step === "done" ? <>
        <div className="previewBuyDone" aria-hidden="true">✓</div>
        <h3 id="preview-buy-title">{tx(lang, "החבילה שודרגה", "Package upgraded")}</h3>
        <p>{txf(lang, "עכשיו עד {0} משתתפים. משתתפים חדשים יכולים להצטרף מיד, ומסך הניהול מתעדכן לבד.", "Now up to {0} participants. New people can join right away, and the management screen updates by itself.", upgrade.maxParticipants)}</p>
        <button type="button" className="primary" onClick={onClose}>{tx(lang, "חזרה לניהול החוויה", "Back to managing the experience")}</button>
      </> : <>
        <h3 id="preview-buy-title">{txf(lang, "כך ייראה חלון התשלום של {0}", "This is how the {0} payment sheet will look", store)}</h3>
        <div className="previewBuyItem">
          <img src="/morivo-icon.svg" alt="" width="48" height="48"/>
          <div><b>{txf(lang, "Morivo · שדרוג לעד {0} משתתפים", "Morivo · upgrade to up to {0} participants", upgrade.maxParticipants)}</b><small>{tx(lang, "רכישה חד-פעמית", "One-time purchase")}</small></div>
          <strong>{price}</strong>
        </div>
        <p className="previewBuyNote">{tx(lang, "באפליקציה, החנות מבקשת כאן אישור (Face ID, טביעת אצבע או סיסמה). אחרי האישור Morivo בודקת את הרכישה ומעדכנת את מספר המקומות.", "In the app, the store asks for confirmation here (Face ID, fingerprint or password). After that, Morivo checks the purchase and updates the number of places.")}</p>
        <div className="consentActions">
          <button type="button" disabled={step === "paying"} onClick={onClose}>{tx(lang, "ביטול", "Cancel")}</button>
          <button type="button" className="primary" disabled={step === "paying"} onClick={() => { setStep("paying"); setTimeout(() => { savePreviewTier(experienceId, upgrade.to); setStep("done"); }, 1200); }}>{step === "paying" ? tx(lang, "מאשרים...", "Confirming...") : tx(lang, "אישור רכישה", "Confirm purchase")}</button>
        </div>
      </>}
    </div>
  </div>, document.body);
}

function UpgradeOptions({ experience, lang, current, options, onDone }) {
  const native = Capacitor.isNativePlatform();
  const [busy, setBusy] = useState(null);
  const [previewing, setPreviewing] = useState(null);
  const dir = typeof document !== "undefined" ? (document.querySelector("[dir]")?.getAttribute("dir") || "rtl") : "rtl";
  const [prices, setPrices] = useState({});
  useEffect(() => { if (native && PAYMENTS_LIVE) storePrices().then(setPrices); }, [native]);
  const sizeLabel = n => txf(lang, "עד {0} משתתפים", "Up to {0} participants", n);
  async function upgrade(u) {
    if (busy) return;
    if (!PAYMENTS_LIVE) { setPreviewing(u); return; }
    if (!native) { showToast(tx(lang, "השדרוג מתבצע באפליקציית Morivo בטלפון. התחברו שם עם אותו חשבון.", "Upgrades are made in the Morivo app on your phone. Sign in there with the same account.")); return; }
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
    {/* Every package, so the whole ladder is in view: the ones already covered are marked, the
        bigger ones can be bought for the difference. */}
    {TIERS.map(t => {
      const u = options.find(o => o.to === t.id);
      if (!u) return <div className={"planUpgradeRow owned" + (t.id === current.id ? " current" : "")} key={t.id}>
        <div><b>{sizeLabel(t.maxParticipants)}</b><small>{t.id === current.id ? tx(lang, "החבילה הנוכחית שלכם", "Your current package") : tx(lang, "כלול בחבילה שלכם", "Included in your package")}</small></div>
        <span className="planUpgradeOwned" aria-hidden="true">✓</span>
      </div>;
      return <div className="planUpgradeRow" key={t.id}>
        <div><b>{sizeLabel(u.maxParticipants)}</b><small>{txf(lang, "תוספת {0}", "Add {0}", prices[u.id] || formatPrice(u, lang))}</small></div>
        <button type="button" className="primary" disabled={!!busy} onClick={() => upgrade(u)}>{busy === u.id ? tx(lang, "רגע...", "One moment...") : tx(lang, "שדרוג", "Upgrade")}</button>
      </div>;
    })}
    {previewing && <PreviewPurchase lang={lang} dir={dir} upgrade={previewing} experienceId={experience.id} price={prices[previewing.id] || formatPrice(previewing, lang)} onClose={() => { setPreviewing(null); onDone?.(); }}/>}
    {!native && <small className="planUpgradeNote">{tx(lang, "השדרוג מתבצע באפליקציה בלבד, דרך App Store או Google Play.", "Upgrades are made in the app only, through the App Store or Google Play.")}</small>}
  </div>;
}

export default function PlanUpgrade({ experience, lang, full = false }) {
  const [open, setOpen] = useState(false);
  const { current, options } = useUpgradeOptions(experience);
  if (!current || (!options.length && !open)) return null;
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
  // Stays while its dialog is open, so buying the biggest size still shows the result.
  if (!current || (!options.length && !open)) return null;
  const label = tx(lang, "שדרוג חבילה", "Upgrade package");
  const button = extra => <button type="button" className={"upgradeTopBtn " + extra} aria-haspopup="dialog" onClick={() => setOpen(true)}>
    <span aria-hidden="true">⬆️</span>{label}<small>{txf(lang, "החבילה שלכם: עד {0}", "Yours: up to {0}", current.maxParticipants)}</small>
  </button>;
  return <>
    {options.length > 0 && <span ref={anchor} className="upgradeTopAnchor">{button("inline")}</span>}
    {options.length > 0 && floating && typeof document !== "undefined" && createPortal(<div className="upgradeTopFloat" dir={dir}>{button("floating")}</div>, document.body)}
    {open && typeof document !== "undefined" && createPortal(<div className="consentOverlay" dir={dir} role="presentation" onClick={() => setOpen(false)}>
      <div className="consentCard upgradeDialog" role="dialog" aria-modal="true" aria-labelledby="upgrade-title" onClick={e => e.stopPropagation()}>
        <div className="upgradeDialogHead"><h3 id="upgrade-title">⬆️ {label}</h3><button type="button" className="feedbackClose" aria-label={tx(lang, "סגירה", "Close")} onClick={() => setOpen(false)}>×</button></div>
        <p className="upgradeDialogLead">{tx(lang, "מצטרפים עוד אנשים? עוברים לחבילה גדולה יותר, וכל המשתתפים החדשים נכנסים מיד.", "More people joining? Move up to a bigger package and everyone new can join right away.")}</p>
        <UpgradeOptions experience={experience} lang={lang} current={current} options={options} onDone={() => setOpen(false)}/>
      </div>
    </div>, document.body)}
  </>;
}
