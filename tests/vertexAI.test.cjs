// functions/vertexAI.js: Vertex AI first; the Gemini API only when Vertex can't reach the model
// (403/404) - never after a timeout, which would wait the whole time again.
const assert = require('node:assert/strict');
const { vertexGenerate } = require('../functions/vertexAI');
const tokenImpl = async () => 'tok';
(async () => {
  let calls = [];
  const res = (status) => ({ ok: status === 200, status });
  // Vertex answers: used as is.
  let r = await vertexGenerate('m', {}, { tokenImpl, apiKey: 'k', fetchImpl: async (url) => { calls.push(url); return res(200); } });
  assert.equal(r.status, 200); assert.equal(calls.length, 1); assert.match(calls[0], /aiplatform/);
  // Vertex can't reach the model: the Gemini API.
  calls = [];
  r = await vertexGenerate('m', {}, { tokenImpl, apiKey: 'k', fetchImpl: async (url) => { calls.push(url); return calls.length === 1 ? res(404) : res(200); } });
  assert.equal(calls.length, 2); assert.match(calls[1], /generativelanguage/);
  // Vertex timed out: no second wait on the Gemini API - the error goes back to the caller.
  calls = [];
  const timeout = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
  await assert.rejects(vertexGenerate('m', {}, { tokenImpl, apiKey: 'k', timeoutMs: 10, fetchImpl: async (url) => { calls.push(url); throw timeout; } }), e => e.name === 'TimeoutError');
  assert.equal(calls.length, 1);
  console.log('vertexAI: Vertex first, Gemini API on 403/404, no fallback after a timeout');
})().catch(e => { console.error(e); process.exit(1); });
