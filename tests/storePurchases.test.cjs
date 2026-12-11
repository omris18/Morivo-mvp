// functions/storePurchases.js: in-app purchases are checked with the store before an experience
// is marked paid - Apple's signed transaction (chain, markers, signature, product, account) or
// Google Play's answer - each purchase pays for one experience only, and nothing is accepted
// while payments are switched off.
const assert = require('node:assert/strict');
const Module = require('node:module');
const { createSign, createPrivateKey, sign } = require('node:crypto');
class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const origLoad = Module._load;
Module._load = function (req) { if (req === 'firebase-functions/v2/https') return { onCall: (o, fn) => fn, HttpsError }; return origLoad.apply(this, arguments); };
const sp = require('../functions/storePurchases');
const chain = require('./fixtures/storekitTestChain.json');

const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const key = createPrivateKey(chain.leafKey);
function jws(payload, { x5c = chain.x5c, alg = 'ES256' } = {}) {
  const head = b64u(JSON.stringify({ alg, x5c })), body = b64u(JSON.stringify(payload));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64u(sig)}`;
}

const docs = new Map();
const ref = path => ({ path, get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }) });
const db = { doc: ref, runTransaction: async fn => fn({ get: r => r.get(), set: (r, d) => docs.set(r.path, { ...(docs.get(r.path) || {}), ...d }) }) };
const admin = { firestore: () => db }; admin.firestore.FieldValue = { serverTimestamp: () => 'now', arrayUnion: (...v) => v };
const owner = { uid: 'owner', token: {} };
docs.set('experiences/e1', { ownerUid: 'owner', adultsCount: 2, childrenCount: 2 });
docs.set('experiences/e2', { ownerUid: 'owner', adultsCount: 10 });
const account = sp.accountToken('owner');
const ios = (extra = {}) => jws({ bundleId: 'com.morivo.app', productId: 'com.morivo.app.experience.small', transactionId: '2000001', appAccountToken: account, environment: 'Sandbox', type: 'Consumable', ...extra });

(async () => {
  // The account token is a UUID (StoreKit's requirement), stable per user, different per user.
  assert.match(account, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(sp.accountToken('owner'), account); assert.notEqual(sp.accountToken('other'), account);

  // Off: nothing is accepted.
  const off = sp.handler(admin, {});
  await assert.rejects(off({ auth: owner, data: { experienceId: 'e1', tierId: 'small', platform: 'ios', jws: ios() } }), e => e.code === 'failed-precondition');

  const on = sp.handler(admin, { enabled: true, appleRootFingerprint: chain.rootFingerprint });
  const buy = (data, auth = owner) => on({ auth, data: { experienceId: 'e1', tierId: 'small', platform: 'ios', ...data } });
  await assert.rejects(buy({ jws: ios() }, null), e => e.code === 'unauthenticated');
  await assert.rejects(buy({ jws: ios() }, { uid: 'stranger', token: {} }), e => e.code === 'permission-denied');
  // Apple: the real Apple root is required - our test chain is refused with the production root.
  const strict = sp.handler(admin, { enabled: true });
  await assert.rejects(strict({ auth: owner, data: { experienceId: 'e1', tierId: 'small', platform: 'ios', jws: ios() } }), e => e.code === 'permission-denied');
  // Tampered payload, a chain in the wrong order, another product, another account: refused.
  const t = ios().split('.'); const forged = JSON.parse(Buffer.from(t[1], 'base64').toString()); forged.productId = 'com.morivo.app.experience.xl';
  await assert.rejects(buy({ jws: `${t[0]}.${b64u(JSON.stringify(forged))}.${t[2]}` }), e => e.code === 'permission-denied');
  await assert.rejects(buy({ jws: jws({}, { x5c: [chain.x5c[1], chain.x5c[0], chain.x5c[2]] }) }), e => e.code === 'permission-denied');
  await assert.rejects(buy({ jws: ios({ productId: 'com.morivo.app.experience.medium' }) }), e => e.code === 'permission-denied');
  await assert.rejects(buy({ jws: ios({ appAccountToken: sp.accountToken('someone-else') }) }), e => e.code === 'permission-denied');
  // A purchase made without this account's token (bought outside the app) is refused too.
  await assert.rejects(buy({ jws: ios({ appAccountToken: undefined }) }), e => e.code === 'permission-denied');
  await assert.rejects(buy({ jws: ios({ revocationDate: 1 }) }), e => e.code === 'permission-denied');
  await assert.rejects(buy({ jws: 'not-a-jws' }), e => e.code === 'invalid-argument');
  // A tier smaller than the group is refused (10 people need "medium").
  await assert.rejects(on({ auth: owner, data: { experienceId: 'e2', tierId: 'small', platform: 'ios', jws: ios() } }), e => e.code === 'failed-precondition');
  // A good purchase: paid for the tier's places, recorded once; sending it again is fine...
  const ok = await buy({ jws: ios() });
  assert.deepEqual(ok, { ok: true, tierId: 'small', maxParticipants: 6, environment: 'sandbox' });
  const e1 = docs.get('experiences/e1');
  assert.equal(e1.paid, true); assert.equal(e1.paidMaxParticipants, 6); assert.equal(e1.paymentProvider, 'app_store'); assert.equal(e1.paidAmount, 5590); assert.equal(e1.paidInSandbox, true);
  await buy({ jws: ios() });
  // ...but the same purchase can't pay for a second experience.
  docs.set('experiences/e3', { ownerUid: 'owner', adultsCount: 2 });
  await assert.rejects(on({ auth: owner, data: { experienceId: 'e3', tierId: 'small', platform: 'ios', jws: ios() } }), e => e.code === 'already-exists');

  // Google Play: the purchase is looked up with Google, for this product and account.
  let asked;
  const play = answer => sp.handler(admin, { enabled: true, tokenImpl: async () => 'tok', fetchImpl: async (url, init) => { asked = { url, init }; return answer; } });
  const res = (status, body) => ({ ok: status === 200, status, json: async () => body });
  const g = (h, data) => h({ auth: owner, data: { experienceId: 'e3', tierId: 'small', platform: 'android', purchaseToken: 'play-token-1', ...data } });
  await assert.rejects(g(play(res(404, {}))), e => e.code === 'permission-denied');
  assert.match(asked.url, /applications\/com\.morivo\.app\/purchases\/products\/com\.morivo\.app\.experience\.small\/tokens\/play-token-1$/);
  assert.equal(asked.init.headers.Authorization, 'Bearer tok');
  await assert.rejects(g(play(res(200, { purchaseState: 2 }))), e => e.code === 'failed-precondition');
  await assert.rejects(g(play(res(200, { purchaseState: 0, obfuscatedExternalAccountId: 'x' }))), e => e.code === 'permission-denied');
  await assert.rejects(g(play(res(200, { purchaseState: 0 }))), e => e.code === 'permission-denied');
  const okG = await g(play(res(200, { purchaseState: 0, obfuscatedExternalAccountId: account })));
  assert.equal(okG.environment, 'production'); assert.equal(docs.get('experiences/e3').paymentProvider, 'google_play');
  await assert.rejects(g(play(res(503, {}))), e => e.code === 'already-exists' || e.code === 'unavailable');
  // Upgrade: e1 was paid for 6 places; more people join - moving to 15 costs only the difference.
  const up = extra => ios({ productId: 'com.morivo.app.upgrade.small_medium', transactionId: '3000001', ...extra });
  await assert.rejects(on({ auth: owner, data: { experienceId: 'e1', upgradeId: 'medium_large', platform: 'ios', jws: ios({ productId: 'com.morivo.app.upgrade.medium_large', transactionId: '3000009' }) } }), e => e.code === 'failed-precondition');
  await assert.rejects(on({ auth: owner, data: { experienceId: 'e1', upgradeId: 'small_medium', platform: 'ios', jws: ios({ transactionId: '3000008' }) } }), e => e.code === 'permission-denied'); // a size product isn't an upgrade
  const upOk = await on({ auth: owner, data: { experienceId: 'e1', upgradeId: 'small_medium', platform: 'ios', jws: up() } });
  assert.equal(upOk.maxParticipants, 15); assert.equal(upOk.upgradeId, 'small_medium');
  let e1u = docs.get('experiences/e1');
  assert.equal(e1u.paidMaxParticipants, 15); assert.equal(e1u.paidAmount, 5590 + 5700);
  // Sent again: nothing is added twice; and the size is now medium, so small_medium no longer applies elsewhere.
  await on({ auth: owner, data: { experienceId: 'e1', upgradeId: 'small_medium', platform: 'ios', jws: up() } });
  assert.equal(docs.get('experiences/e1').paidAmount, 5590 + 5700);
  await assert.rejects(on({ auth: owner, data: { experienceId: 'e1', upgradeId: 'small_medium', platform: 'ios', jws: up({ transactionId: '3000002' }) } }), e => e.code === 'failed-precondition');
  // Upgrades are for paid experiences only.
  docs.set('experiences/e9', { ownerUid: 'owner', adultsCount: 2 });
  await assert.rejects(on({ auth: owner, data: { experienceId: 'e9', upgradeId: 'small_medium', platform: 'ios', jws: up({ transactionId: '3000003' }) } }), e => e.code === 'failed-precondition');
  console.log('storePurchases: off by default; Apple chain, markers, signature, product, account and refunds; Google Play lookup; tier covers the group; one purchase per experience; upgrades for the difference only');
})().catch(e => { console.error(e); process.exitCode = 1; });
