// functions/terms.js: accepting the terms is explicit and recorded - version, how, when, from where -
// once per version; an outdated version is refused; the version is the documents' own date.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const orig = Module._load;
Module._load = function (req) { if (req === 'firebase-functions/v2/https') return { onCall: (o, fn) => fn, HttpsError }; return orig.apply(this, arguments); };
const terms = require('../functions/terms');
const { TERMS_VERSION } = require('../functions/termsVersion');

// The accepted version is the legal documents' "last updated" date.
assert.equal(fs.readFileSync('lib/legalText.js', 'utf8').match(/LEGAL_UPDATED = "([^"]+)"/)[1], TERMS_VERSION);

const docs = new Map(); let seq = 0;
const ref = path => ({ path, get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }) });
const db = {
  doc: ref, collection: p => ({ doc: () => ref(`${p}/h${++seq}`) }),
  runTransaction: async fn => fn({ get: r => r.get(), set: (r, d, o) => docs.set(r.path, o?.merge ? { ...(docs.get(r.path) || {}), ...d } : d) }),
};
const admin = { firestore: () => db }; admin.firestore.FieldValue = { serverTimestamp: () => 'now' };
const accept = terms.handler(admin);
const req = (data, auth = { uid: 'u1', token: { email: 'a@b.c', firebase: { sign_in_provider: 'google.com' } } }) =>
  accept({ auth, data, rawRequest: { ip: '203.0.113.7', headers: { 'user-agent': 'TestBrowser/1.0', 'x-forwarded-for': '203.0.113.7, 198.51.100.2' } } });
(async () => {
  await assert.rejects(accept({ data: { action: 'status' } }), e => e.code === 'unauthenticated');
  assert.deepEqual(await req({ action: 'status' }), { version: TERMS_VERSION, accepted: false });
  await assert.rejects(req({ version: '2020-01-01', context: 'signup' }), e => e.code === 'failed-precondition');
  await req({ version: TERMS_VERSION, context: 'signup', termsRead: true });
  const rec = docs.get('termsAcceptances/u1');
  assert.equal(rec.version, TERMS_VERSION); assert.equal(rec.context, 'signup'); assert.equal(rec.email, 'a@b.c');
  assert.equal(rec.provider, 'google.com'); assert.equal(rec.ip, '203.0.113.7'); assert.equal(rec.userAgent, 'TestBrowser/1.0'); assert.equal(rec.readDocuments, true);
  assert.equal(rec.forwardedFor, '203.0.113.7, 198.51.100.2');
  assert.deepEqual(await req({ action: 'status' }), { version: TERMS_VERSION, accepted: true });
  // Accepting the same version again adds no history; an unknown context is stored as sign-in.
  await req({ version: TERMS_VERSION, context: 'join' });
  assert.equal([...docs.keys()].filter(k => k.includes('/history/')).length, 1);
  await req({ version: TERMS_VERSION, context: 'weird' }, { uid: 'u2', token: { firebase: { sign_in_provider: 'anonymous' } } });
  assert.equal(docs.get('termsAcceptances/u2').context, 'signin'); assert.equal(docs.get('termsAcceptances/u2').email, null);
  console.log('terms: version = documents date, explicit acceptance recorded with how/when/where, once per version, old versions refused');
})().catch(e => { console.error(e); process.exitCode = 1; });
