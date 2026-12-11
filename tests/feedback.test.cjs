// functions/feedback.js: the report button's submissions, automatic error counts and the master
// inbox - sign-in required, daily caps, no join codes in the stored path, master-only inbox.
const assert = require('node:assert/strict');
const Module = require('node:module');
class HttpsError extends Error { constructor(code, message) { super(message); this.code = code; } }
const origLoad = Module._load;
Module._load = function (req, parent, isMain) {
  if (req === 'firebase-functions/v2/https') return { onCall: (o, fn) => fn, HttpsError };
  return origLoad.apply(this, arguments);
};
const { handlers } = require('../functions/feedback');

const docs = new Map(); let seq = 0; const files = [];
const INC = n => ({ __inc: n });
const apply = (path, data, merge) => {
  const prev = merge ? docs.get(path) || {} : {};
  const next = { ...prev };
  for (const [k, v] of Object.entries(data)) next[k] = v && v.__inc ? (Number(prev[k]) || 0) + v.__inc : v;
  docs.set(path, next);
};
const ref = path => ({ id: path.split('/').at(-1), path, get: async () => ({ exists: docs.has(path), data: () => docs.get(path) }), set: async (d, o) => apply(path, d, o?.merge) });
const db = {
  doc: ref,
  collection: name => ({
    doc: () => ref(`${name}/f${++seq}`),
    orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [...docs.keys()].filter(k => k.startsWith(name + '/')).map(k => ({ id: k.split('/')[1], data: () => docs.get(k) })) }) }) }),
    where: () => ({ count: () => ({ get: async () => ({ data: () => ({ count: 1 }) }) }) }),
    count: () => ({ get: async () => ({ data: () => ({ count: 2 }) }) }),
  }),
  collectionGroup: () => ({ count: () => ({ get: async () => ({ data: () => ({ count: 9 }) }) }) }),
  runTransaction: async fn => fn({ get: r => r.get(), set: (r, d, o) => apply(r.path, d, o?.merge) }),
};
const admin = { firestore: () => db, storage: () => ({ bucket: () => ({ name: 'b', file: p => ({ save: async buf => files.push([p, buf.length]) }) }) }) };
admin.firestore.FieldValue = { serverTimestamp: () => 'now', increment: INC };

const submit = handlers.submitFeedbackHandler(admin), report = handlers.reportClientErrorHandler(admin), inbox = handlers.masterInboxHandler(admin);
const user = { uid: 'u1', token: {} };
(async () => {
  await assert.rejects(submit({ data: { text: 'hello' } }), e => e.code === 'unauthenticated');
  await assert.rejects(submit({ auth: user, data: { text: 'x' } }), e => e.code === 'invalid-argument');
  const png = 'data:image/png;base64,' + Buffer.from('fake image').toString('base64');
  await submit({ auth: user, data: { kind: 'idea', text: ' Add dark mode ', wantsReply: true, contact: 'a@b.c', image: png,
    context: { view: 'studio', path: '/join?code=SECRET#x', appVersion: '1.22.0', platform: 'ios', experienceId: 'exp1', recentErrors: ['boom'] } } });
  const fb = [...docs.entries()].find(([k]) => k.startsWith('feedback/'))[1];
  assert.equal(fb.kind, 'idea'); assert.equal(fb.text, 'Add dark mode'); assert.equal(fb.contact, 'a@b.c'); assert.equal(fb.status, 'open');
  assert.equal(fb.context.path, '/join'); assert.equal(fb.context.platform, 'ios'); assert.deepEqual(fb.context.recentErrors, ['boom']);
  assert.match(fb.imageUrl, /feedback%2Ff\d+\.png\?alt=media&token=/); assert.equal(files.length, 1);
  // No contact kept unless the person asked to be contacted; a bad image is refused.
  await submit({ auth: user, data: { text: 'Broken button', contact: 'a@b.c' } });
  assert.equal([...docs.values()].filter(d => d.text === 'Broken button')[0].contact, null);
  await assert.rejects(submit({ auth: user, data: { text: 'with bad image', image: 'data:text/html;base64,AAAA' } }), e => e.code === 'invalid-argument');
  // Daily cap: 10 reports per person per day (2 used above; a refused one does not count).
  for (let i = 0; i < 8; i++) await submit({ auth: user, data: { text: 'report ' + i } });
  await assert.rejects(submit({ auth: user, data: { text: 'one too many' } }), e => e.code === 'resource-exhausted');

  // The website's contact form: always needs an email to answer, kept even without wantsReply.
  const other = { uid: 'site-visitor', token: {} };
  await assert.rejects(submit({ auth: other, data: { kind: 'contact', text: 'Hello there' } }), e => e.code === 'invalid-argument');
  await submit({ auth: other, data: { kind: 'contact', text: '[General] Dana\n\nHello there', contact: 'dana@example.com' } });
  const msg = [...docs.values()].find(d => d.kind === 'contact');
  assert.equal(msg.contact, 'dana@example.com');
  // A cap across everyone too (anonymous accounts are cheap): 300 a day in total.
  docs.set(`feedbackLimits/feedbackAll_everyone_${new Date().toISOString().slice(0, 10)}`, { count: 300 });
  await assert.rejects(submit({ auth: { uid: 'fresh-account', token: {} }, data: { text: 'over the total' } }), e => e.code === 'resource-exhausted');

  // Errors: one document per distinct error and version, counted.
  assert.deepEqual(await report({ data: { message: 'x' } }), { ok: false });
  for (let i = 0; i < 3; i++) await report({ auth: user, data: { message: 'TypeError: a is undefined', stack: 'at f', context: { appVersion: '1.22.0', platform: 'web', view: 'runtime' } } });
  await report({ auth: user, data: { message: 'TypeError: a is undefined', context: { appVersion: '1.22.1', platform: 'web' } } });
  const errs = [...docs.entries()].filter(([k]) => k.startsWith('clientErrors/')).map(([, v]) => v);
  assert.equal(errs.length, 2); assert.equal(errs.find(e => e.appVersion === '1.22.0').count, 3); assert.equal(errs[0].status, 'open');

  // Inbox: master only; lists, stats and marking handled.
  await assert.rejects(inbox({ auth: user, data: {} }), e => e.code === 'permission-denied');
  const master = { uid: 'm', token: { email: require('../functions/masterAccess').MASTER_EMAIL, email_verified: true } };
  const out = await inbox({ auth: master, data: {} });
  assert.ok(out.feedback.length >= 10); assert.equal(out.errors.length, 2); assert.equal(out.stats.participants, 9);
  await inbox({ auth: master, data: { action: 'resolve', collection: 'feedback', id: out.feedback[0].id } });
  assert.equal(docs.get('feedback/' + out.feedback[0].id).status, 'resolved');
  await assert.rejects(inbox({ auth: master, data: { action: 'resolve', id: '../x' } }), e => e.code === 'invalid-argument');
  console.log('feedback: sign-in, text and image checks, no join codes stored, contact only on request, daily caps, error counts per version, master-only inbox');
})().catch(e => { console.error(e); process.exitCode = 1; });
