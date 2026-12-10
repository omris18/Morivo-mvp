"use client";
// Buying an experience's size tier in the apps (App Store / Google Play), through
// @capgo/native-purchases. The store charges; functions/storePurchases.js checks the purchase
// with Apple or Google and marks the experience paid; only then is the purchase finished
// (iOS) or consumed (Android, so the same size can be bought again for the next trip).
// If the app closes in between, the purchase stays unfinished in the store's queue and
// recoverStorePurchases() completes it on the next launch.
// Used only when payments are live (lib/plans.js PAYMENTS_LIVE) - and the server refuses every
// purchase until PAYMENTS_ENABLED is switched on too.
import { Capacitor } from "@capacitor/core";
import { httpsCallable } from "firebase/functions";
import { functions } from "./firebase";
import { ensureUser } from "./morivoData";
import { storeAccountToken } from "./storeAccount";
import { TIERS, UPGRADES } from "./plans";

const PENDING_KEY = "morivo_pending_purchases";
const plugin = () => import("@capgo/native-purchases");
const readPending = () => { try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "{}"); } catch { return {}; } };
const writePending = v => { try { localStorage.setItem(PENDING_KEY, JSON.stringify(v)); } catch {} };

export const storeAvailable = () => Capacitor.isNativePlatform();

// The store's own price for each tier, in the buyer's currency ({tierId: "₪55.90"}).
export async function storePrices() {
  if (!storeAvailable()) return {};
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const all = [...TIERS, ...UPGRADES];
    const { products } = await NativePurchases.getProducts({ productIdentifiers: all.map(t => t.productId), productType: PURCHASE_TYPE.INAPP });
    const out = {};
    for (const p of products || []) { const t = all.find(x => x.productId === p.identifier); if (t && p.priceString) out[t.id] = p.priceString; }
    return out;
  } catch { return {}; }
}

// what: {tierId} for a size, or {upgradeId} for moving a paid experience up (plans.UPGRADES).
async function verifyAndFinish(NativePurchases, transaction, experienceId, what) {
  const platform = Capacitor.getPlatform();
  const token = transaction.purchaseToken || transaction.transactionId;
  await httpsCallable(functions, "verifyStorePurchase")({
    experienceId, ...what, platform,
    ...(platform === "ios" ? { jws: transaction.jwsRepresentation } : { purchaseToken: token }),
  });
  if (platform === "ios") await NativePurchases.finishTransaction({ transactionId: transaction.transactionId });
  else await NativePurchases.consumePurchase({ purchaseToken: token });
  const pending = readPending(); delete pending[transaction.transactionId]; writePending(pending);
}

// Buys `tier` for the experience. Resolves when the experience is paid; throws {cancelled:true}
// if the person closed the store sheet.
export async function buyTier(experienceId, tier) { return buyProduct(experienceId, tier.productId, { tierId: tier.id }); }
// Moving a paid experience to a bigger size: the store charges the difference only.
export async function buyUpgrade(experienceId, upgrade) { return buyProduct(experienceId, upgrade.productId, { upgradeId: upgrade.id }); }

async function buyProduct(experienceId, productId, what) {
  const user = await ensureUser();
  const { NativePurchases, PURCHASE_TYPE } = await plugin();
  let transaction;
  try {
    transaction = await NativePurchases.purchaseProduct({
      productIdentifier: productId, productType: PURCHASE_TYPE.INAPP,
      appAccountToken: await storeAccountToken(user.uid), autoAcknowledgePurchases: false,
    });
  } catch (e) {
    if (/cancel/i.test(String(e?.message || e?.code || ""))) throw Object.assign(new Error("cancelled"), { cancelled: true });
    throw e;
  }
  writePending({ ...readPending(), [transaction.transactionId]: { experienceId, ...what } });
  await verifyAndFinish(NativePurchases, transaction, experienceId, what);
}

// On launch: purchases paid for but not finished (the app closed, or the network dropped).
export async function recoverStorePurchases() {
  if (!storeAvailable()) return;
  const pending = readPending();
  if (!Object.keys(pending).length) return;
  try {
    const { NativePurchases } = await plugin();
    const { transactions } = await NativePurchases.getUnfinishedTransactions();
    for (const tr of transactions || []) {
      const p = pending[tr.transactionId];
      if (p) await verifyAndFinish(NativePurchases, tr, p.experienceId, p.upgradeId ? { upgradeId: p.upgradeId } : { tierId: p.tierId }).catch(() => {});
    }
  } catch {}
}
