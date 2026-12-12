// Every callable Cloud Function must start from functions/origins.js CALLABLE, so the single
// App Check switch (APP_CHECK_ENFORCED) covers all of them - a new function that sets its own
// options would silently stay open when App Check is turned on.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { CALLABLE, ALLOWED_ORIGINS, APP_CHECK_ENFORCED } = require('../functions/origins');
assert.equal(CALLABLE.cors, ALLOWED_ORIGINS);
assert.equal(CALLABLE.enforceAppCheck, APP_CHECK_ENFORCED);
const bad = [];
for (const f of fs.readdirSync('functions').filter(f => f.endsWith('.js'))) {
  const src = fs.readFileSync(`functions/${f}`, 'utf8');
  for (const m of src.matchAll(/onCall\(\s*(\{[^}]*\}|\w+)/g)) {
    const opts = m[1];
    const ok = opts.includes('...CALLABLE') || (opts === 'opts' || /\.\.\.opts/.test(opts)) && /const opts = \{ \.\.\.CALLABLE/.test(src);
    if (!ok) bad.push(`${f}: onCall(${opts.slice(0, 60)}`);
  }
}
assert.deepEqual(bad, [], 'callable functions not using CALLABLE:\n' + bad.join('\n'));
console.log(`appCheck: every callable function uses the shared options (App Check ${APP_CHECK_ENFORCED ? 'ENFORCED' : 'not enforced yet'})`);
