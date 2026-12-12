// Gemini through Google Cloud's Vertex AI instead of the Gemini API (generativelanguage). The
// Gemini API's terms don't allow apps likely to be used by people under 18 - and children take
// part in Morivo's family experiences - so every Gemini call goes through Vertex AI, which runs
// under the Google Cloud terms of the project (store/STORE_GUIDE_HE.md, the legal review).
// Authentication is the Cloud Functions service account itself (no API key): its access token
// comes from the metadata server. Needs the Vertex AI API enabled in the project and the
// runtime service account allowed to call it (the deploy workflow checks both).
const PROJECT = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || "morivo-mvp";
const LOCATION = process.env.VERTEX_LOCATION || "global";
const TOKEN_URL = "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token";

let cached = { token: null, until: 0 };
async function accessToken(fetchImpl = fetch) {
  if (cached.token && Date.now() < cached.until) return cached.token;
  const res = await fetchImpl(TOKEN_URL, { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`Vertex AI sign-in failed (HTTP ${res.status})`);
  const json = await res.json();
  cached = { token: json.access_token, until: Date.now() + Math.max(60, (json.expires_in || 300) - 120) * 1000 };
  return cached.token;
}

function vertexUrl(model, location = LOCATION) {
  const host = location === "global" ? "aiplatform.googleapis.com" : `${location}-aiplatform.googleapis.com`;
  return `https://${host}/v1/projects/${PROJECT}/locations/${location}/publishers/google/models/${model}:generateContent`;
}

// One generateContent call. Same request and answer shape as the Gemini API.
// Vertex AI first. If the project can't reach the model there (HTTP 403/404 - e.g. while the
// project's Vertex AI access isn't fully set up) and an apiKey is given, the same request goes to
// the Gemini API instead, so planning, hotels and attractions keep working exactly as before.
// The log line says which one answered, so the switch to Vertex can be confirmed.
async function vertexGenerate(model, body, { fetchImpl = fetch, tokenImpl = accessToken, timeoutMs, apiKey } = {}) {
  const init = headers => ({
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
  });
  let vertexRes = null, vertexError = null;
  try {
    const token = await tokenImpl(fetchImpl);
    vertexRes = await fetchImpl(vertexUrl(model), init({ Authorization: `Bearer ${token}` }));
    if (vertexRes.ok || ![403, 404].includes(vertexRes.status)) return vertexRes;
  } catch (e) { vertexError = e; }
  // A request that ran out of time isn't retried on the Gemini API: that would wait as long again.
  if (!apiKey || /Timeout|Abort/.test(vertexError?.name || "")) {
    if (vertexRes) return vertexRes;
    throw vertexError;
  }
  console.warn(`Vertex AI unavailable for ${model} (${vertexRes ? `HTTP ${vertexRes.status}` : vertexError?.message}); using the Gemini API`);
  return fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, init({ "x-goog-api-key": apiKey }));
}

module.exports = { vertexGenerate, vertexUrl, accessToken, PROJECT, LOCATION };
