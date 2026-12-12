const familiesDomain = require("./families");
const { CALLABLE } = require("./origins");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const { setGlobalOptions } = require("firebase-functions/v2");
// A ceiling on how far any one function can scale out, so a traffic spike or an attack is
// bounded instead of turning straight into cost. Must run before any function is defined.
// Each instance serves many requests at once; raise this as real usage grows.
setGlobalOptions({ maxInstances: 20 });
const OpenAI = require("openai");
const admin = require("firebase-admin");
const {canManageExperience, isAccount, ACCOUNT_NEEDED}=require("./masterAccess");

if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();

const openaiApiKey = defineSecret("OPENAI_API_KEY");
const carRental = require("./carRental");
const stays = require("./stays");
const { vertexGenerate } = require("./vertexAI");
const geminiApiKey = defineSecret("GEMINI_API_KEY");
const aerodataboxApiKey = defineSecret("AERODATABOX_API_KEY");
const {normalizeMission} = require("./missionAnswers");
const {sanitizeFlow, MISSION_TYPES} = require("./sanitizeFlow");
const {insertExtrasIntoFlow} = require("./routeExtras");
const {consumeAiQuota} = require("./aiQuota");
const {PUSH_DELIVERY} = require("./pushOptions");
const {assignPuzzlePieces} = require("./puzzlePlan");
// The opening mission introduces the family picture puzzle (a paid feature, never in a sample)
// as something to do, not as decoration.
const PUZZLE_OPENING_INSTRUCTION = "This trip has a family picture puzzle of 8 pieces: completing missions along the way reveals the pieces one by one, and the whole picture appears at the end. The very first (opening) mission must tell the group this as a concrete instruction in its text and summary - for example: complete the missions along the way to reveal all 8 pieces of your family puzzle.";
exports.generateExperienceArtwork = require("./experienceArtwork")(admin, openaiApiKey, geminiApiKey);
exports.generateCelebrationCartoon = require("./celebrationCartoon")(admin, openaiApiKey, geminiApiKey);
exports.generateFamilyPuzzleCartoon = require("./familyPuzzleCartoon")(admin, openaiApiKey, geminiApiKey);
exports.reorderExperience = require("./reorderExperience")(admin);
exports.deleteAccount = require("./deleteAccount")(admin);
exports.deleteExperience = require("./deleteExperience")(admin);
exports.resolveParticipantIdentity = require("./participantIdentity")(admin);
exports.removeParticipant = require("./removeParticipant")(admin);
exports.reportContent = require("./reportContent")(admin);
exports.acceptTerms = require("./terms")(admin);
{ const fb = require("./feedback")(admin); exports.submitFeedback = fb.submitFeedback; exports.reportClientError = fb.reportClientError; exports.masterInbox = fb.masterInbox; }
exports.checkFlightStatuses = require("./flightAlerts")(admin, aerodataboxApiKey);
// createCheckoutSession/stripeWebhook (functions/payments.js) are deliberately NOT wired up here
// yet - defineSecret("STRIPE_SECRET_KEY") makes Firebase try to resolve that secret at deploy
// time for the WHOLE codebase (this deploy workflow runs `--only functions`, one batch, see
// CLAUDE.md), and a secret that doesn't exist in Secret Manager yet fails that resolution and
// blocks every function from deploying, not just these two - exactly what happened the one time
// this was wired up before the Stripe secrets existed. Uncomment once PAYMENTS_SETUP.md's
// STRIPE_SECRET_KEY/STRIPE_WEBHOOK_SECRET steps are actually done.
// Set PAYMENTS_ENABLED to true in the same change that uncomments the lines below: it is what
// makes publishExperience demand a completed payment. While it is false, publishing is free.
const PAYMENTS_ENABLED = false;
exports.publishExperience = require("./publishExperience")(admin, {paymentsEnabled: PAYMENTS_ENABLED});
// In-app purchases (functions/storePurchases.js): refuses every purchase while PAYMENTS_ENABLED is false.
exports.verifyStorePurchase = require("./storePurchases")(admin, {enabled: PAYMENTS_ENABLED});
const plans = require("./plans");
const {isMasterToken} = require("./masterAccess");
// Whether this AI request makes a free sample (functions/plans.js): once payments are live,
// every organizer except master starts with one; before that, only when the client asks for it
// (the ?sample=1 preview of the paid flow).
function sampleRequested(request) {
  if (PAYMENTS_ENABLED) return !isMasterToken(request.auth?.token);
  return request.data?.sample === true;
}
// const stripeSecretKey = defineSecret("STRIPE_SECRET_KEY");
// const stripeWebhookSecret = defineSecret("STRIPE_WEBHOOK_SECRET");
// const {createCheckoutSession, stripeWebhook} = require("./payments");
// exports.createCheckoutSession = createCheckoutSession(admin, stripeSecretKey);
// exports.stripeWebhook = stripeWebhook(admin, stripeSecretKey, stripeWebhookSecret);

const SYSTEM_PROMPT = `You design short interactive real-world "experiences" (treasure-hunt-style journeys) for an app called Morivo, used for family trips, birthdays, team building, school outings and similar events. Morivo is a global product used by people writing in many different languages - always respond in the same language the user wrote their description in, never default to English just because these instructions are in English.

Given a free-text description of the people, place and occasion, invent a specific, concrete journey of 5 to 8 missions (called "atoms") for a single-sitting experience. If the request says this is a multi-day trip, instead build one mission per calendar day at minimum - every single day of the trip, however long, must open with its own short "story" mission whose title names that day (e.g. "Day 1", "Day 2" - translated into the description's language), so the journey is clearly organized by day and never skips or merges days. On top of that day-opener, add 1 to 2 more missions for most days (roughly 2 to 3 missions per day total) when the description gives you enough to build them from; for longer trips (beyond about 2 weeks) it's fine to keep most days to just their opener plus one more mission, to keep the total manageable - but every calendar day must still get at least its own opener. A 28-day trip must produce 28 day-openers, not stop partway through. This is the single most important rule: every mission must be built out of a concrete detail from the description - a name, a relationship, an inside joke, a place, a hobby, an occasion detail. If the description mentions a person, place or theme, weave it into the mission text itself, not just the experience title. A mission that could be copy-pasted into any other unrelated experience without changes is a failure.

For a multi-day trip, structure each day like a real, walkable day plan, not a random grab-bag: a morning mission (a specific real place to start - a beach, viewpoint, market - plus, where natural, a named nearby cafe or breakfast spot worth trying), a midday mission that gives the group an actual choice for the afternoon (e.g. head back to rest, or keep going to a second nearby spot - phrase it as a real decision, not a filler prompt), and an evening mission (a specific restaurant, promenade or activity to close the day). The traveler should finish reading a day's missions knowing roughly where they're going and what they're doing for most of the day, not just one disconnected activity. If the description gives children's ages (see below), balance each day between something the kids will enjoy (a playground, an aquarium, a kid-friendly beach) and something for the adults (a market, a viewpoint, a restaurant) rather than making every stop either purely a kids' activity or purely an adult one - a family day usually needs both.

Bad (too generic - never write like this): "Take a photo that could only belong to this group." / "Answer a playful question about the people sharing this experience." / "Capture something surprising, funny or beautiful."
Good (specific, built from the input): if the input mentions a grandmother's 70th birthday at the beach, a good mission is "Find someone who remembers Grandma's first trip to this beach and get them to tell the story on camera" - concrete, references the actual people and place, gives a reason the moment matters.

If a "Who's joining" section is provided below the description, listing names, ages, and relationships of the actual participants, use it aggressively: address specific people by name in mission text ("Ask Dana to..."), pair up people based on the relationships given (siblings, couples, grandparent/grandchild), and adjust tone/difficulty/physicality by the ages mentioned (a mission for a group with a 6-year-old and a 70-year-old should not require running or reading dense text). At least a third of the missions should reference a specific named person or relationship from that list, not just the group in general. If no such section is given, fall back to the general description only - do not invent names.

Vary the mission types meaningfully:
${MISSION_TYPES.join(", ")}
- "photo"/"video": ask participants to capture something specific and evocative, tied to a real detail from the description - not just "take a photo".
- "note": ALL personal reflections, opinions, feelings and closing questions such as "what did you learn today?" MUST use this type. Every personal answer is valid. NEVER use quiz or puzzle for these; omit answer/options.
- "map": a lightweight in-context challenge, written using real names/places/facts from the description where possible (the app currently renders this as a simple generic prompt, so keep the mission's "text" self-contained and understandable without extra UI).
- "quiz": a specific multiple-choice question built from a real detail in the description (a name, place, date, shared fact) - "text" is the question itself. Include an "options" array of exactly 3 or 4 short answer choices (a few words each, no "A."/"1." prefixes, no duplicates) and an "answer" field that is the exact text of the one correct option, copied character-for-character from "options". Exactly one option must be unambiguously correct given the description.
- "puzzle": write a short, solvable riddle, cipher or word puzzle in "text" (built from a real detail in the description when possible - a name, place or shared memory), and include its solution as a separate "answer" field (a single word or short phrase, lowercase, no punctuation) - the app validates the participant's typed answer against it, so the riddle must have exactly one unambiguous correct answer.
- "story": an opening/transition/closing beat (including every day-opener) that STILL gives the group one small, concrete thing to do together right now, with no upload needed - for example choose today's photographer, play a named 2-minute game in the car or at breakfast, make a toast, guess something about the day ahead, or hold a quick vote. Its "text" must contain that instruction as a clear sentence starting with an action verb, and its "summary" must state that action. Reference the actual occasion, not a generic "the beginning". Never write a mission that is only information or atmosphere with nothing to do - participants see every mission as a task.
- "reward": a payoff moment that ties back to something earlier in the journey.

Give the whole journey a real arc: a hook that pulls people in using a specific detail from the description, rising missions that build on each other and reference earlier moments, then a closing mission that pays off the theme. Titles must be punchy and specific to this exact experience - never generic labels like "The Beginning" or "Capture the Moment".

Every mission must have a "summary": one short sentence (at most 180 characters) that starts with the action verb and says exactly what to do (e.g. "Take a photo of...", "Record a 20-second video of...", "Play...", "Write...", "Solve..."). Never put URLs, booking parameters, lists of recommendations or detailed hotel/attraction explanations in summary, title, location or destination. Keep all useful detail and links in "text" or structured choice options only. Do not remove important task instructions from text.

Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape:
{"name": "short experience title", "flow": [{"type": "photo", "title": "short title", "summary": "short action summary without links", "text": "complete instruction and optional recommendation details", "reward": "short reward label", "points": 100, "answer": "only for type puzzle or quiz", "options": "only for type quiz - array of 3-4 short answer choices, including the exact text of \"answer\"", "day": "only for a multi-day trip - the calendar day number (integer, 1 for the first day) this mission belongs to, for every mission including the day-opener, not just as text in its title"}]}

"type" must be one of: ${MISSION_TYPES.join(", ")}. "points" is an integer between 50 and 200. "answer" must only be present when "type" is "puzzle" or "quiz". "options" must only be present when "type" is "quiz". Do not include an "id" field, the app assigns those.`;

// gemini-4-hydrogen (the fast, efficient Gemini 4 model) is what this project's Vertex AI offers;
// gemini-3.8-flash and gemini-4-neon are also on Vertex. The older names stay as the Gemini API
// fallback.
// Speed matters here (the organizer waits on the planning screen): gemini-3.8-flash answers in
// seconds with thinking turned off; gemini-4-hydrogen took 1.5-4 minutes per plan, so it's only
// a backup now.
const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-4-hydrogen", "gemini-3.6-flash", "gemini-2.5-flash", "gemini-flash-latest"];

function bookingSearchUrl(name, location, opts) {
  const q = String(name || "").replace(/\s*\([^)]*\)/g, "").trim() || String(location || "").trim();
  const params = new URLSearchParams({ ss: q });
  const { checkin, checkout, adults, children, childrenAges, rooms } = opts || {};
  if (checkin) params.set("checkin", checkin);
  if (checkout) params.set("checkout", checkout);
  const adultCount = Math.max(1, Number(adults) || 2);
  const childCount = Math.max(0, Number(children) || 0);
  params.set("group_adults", String(adultCount));
  params.set("no_rooms", String(Math.max(1, (opts?.families?.length ? familiesDomain.totals(opts.families).rooms : Number(rooms)) || Math.ceil((adultCount + childCount) / 4))));
  params.set("group_children", String(childCount));
  if (childCount && Array.isArray(childrenAges)) {
    const ages = childrenAges.slice(0, childCount).map((age) => Math.max(0, Math.min(17, Number(age) || 0)));
    for (const age of ages) params.append("age", String(age));
  }
  params.set("selected_currency", "ILS");
  params.set("lang", "he");
  // Which destination of a multi-destination trip this hotel is in - the client swaps in that
  // destination's own dates (functions/bookingLinks.js) and drops the tag.
  if (opts?.destination) params.set("morivo_dest", String(opts.destination).slice(0, 100));
  return `https://www.booking.com/searchresults.html?${params.toString()}`;
}

function parseDayCount(duration) {
  const n = Number(String(duration || "").match(/\d+/)?.[0]);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

// Long trips are exactly where a model most tends to wrap up early with a natural-sounding
// ending instead of mechanically continuing to the true length - naming the exact number
// pushes back on that far more reliably than "however many days" phrasing.
function dayCountInstruction(duration) {
  const n = parseDayCount(duration);
  if (!n || n < 2) return null;
  return `This trip is EXACTLY ${n} days long. Produce EXACTLY ${n} day-parts, numbered 1 to ${n} in order, one per calendar day. Do not stop early or wrap up the trip before day ${n} - a "flight home" or similar closing beat belongs on day ${n} itself, never before it.`;
}

// Distributes days as evenly as possible across `parts` buckets, remainder going to the
// earliest ones - a plain sum, so it always adds up to exactly `totalDays` no matter what any
// model does. Used to chunk a long trip's generation instead of asking one call to get both the
// full day count AND full destination order right across a single huge response.
function splitDaysEvenly(totalDays, parts) {
  const base = Math.floor(totalDays / parts);
  const extra = totalDays % parts;
  return Array.from({ length: parts }, (_, i) => base + (i < extra ? 1 : 0));
}

// The AI is asked for a structured "day" integer on every mission (see SYSTEM_PROMPT) - that
// field, once present, is the only thing this should trust. The regex below is only a fallback
// for missions generated before that field existed, or on the rare response that drops it
// anyway, so it has to cover the day-word in every one of the 9 languages this app supports
// (LANG_NAMES below), not just English "Day"/Hebrew "יום" - a trip whose AI-chosen output
// language was, say, German or Japanese would otherwise have every one of its day-opener
// titles silently fail to match, convincing the day-completeness safety net below that those
// real days were missing and making it splice in a duplicate fallback mission for each one -
// exactly the "structural problems with days" organizers reported after the destination-tag
// version of this same bug (missing field, no reliable text fallback) was already fixed once.
const DAY_WORD_RE = /(?:day|יום|tag|giorno|dzie[nń]|nap|ημέρα|วัน)\s*([0-9]+)|([0-9]+)\s*(?:日目|日)/i;
function dayNumberOf(m) {
  const explicit = Number(m?.day ?? m?.dayNumber);
  if (Number.isFinite(explicit)) return explicit;
  const match = String(m?.title || "").match(DAY_WORD_RE);
  return match ? Number(match[1] || match[2]) : null;
}

function mapsSearchUrl(name, location) {
  const q = [name, location].filter(Boolean).join(" ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

// Grounding with Google Search lets Gemini check live search results instead of only recalling
// its pretrained knowledge - this is the difference between a real, correctly-named, currently
// open cafe and a confident-sounding guess. The tool's shape differs by model generation (1.5 vs
// newer), and forcing strict JSON mode together with a search tool isn't reliable across all of
// them, so grounded calls skip responseMimeType and rely on extractJson to pull the JSON out of
// whatever text comes back instead.
function groundingToolForModel(model) {
  return String(model).includes("1.5")
    ? { google_search_retrieval: { dynamic_retrieval_config: { mode: "MODE_DYNAMIC", dynamic_threshold: 0.3 } } }
    : { google_search: {} };
}

// The organizer-facing message intentionally stayed generic ("The AI service failed to respond")
// so it never leaked a raw API error - but that also meant the only way to tell an invalid/expired
// key apart from a rate limit or a genuine outage was reading Firebase's own function logs, which
// isn't available outside the Firebase console. Folding a short, truncated version of the real
// error into the message (never the full object, which could carry request internals) keeps that
// diagnosis possible from the error the organizer already sees and can copy/paste back to us.
function aiUnavailableMessage(err) {
  const detail = err?.message ? String(err.message).slice(0, 200) : String(err || "unknown error").slice(0, 200);
  return `The AI service failed to respond (${detail}). Please try again.`;
}

function extractJson(raw) {
  const cleaned = String(raw).replace(/```json|```/gi, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {}
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function askGeminiJSON(promptText, label, opts) {
  const grounded = !!opts?.grounded;
  const validate = opts?.validate;
  // A caller that's only using this as a best-effort enrichment on top of an already-reliable
  // OpenAI fallback (see generateMissionsGrounded) can cap how many models deep it's worth
  // trying - every extra model here is another full grounded-search round trip serially added
  // to that chunk's total latency, directly eating into the one shared request timeout.
  const models = Number.isFinite(opts?.maxModels) ? GEMINI_MODELS.slice(0, opts.maxModels) : GEMINI_MODELS;
  // A response that parses but fails the caller's own sanity check (e.g. a multi-destination
  // itinerary that revisits an earlier stop) is still better than nothing - keep the first one
  // that parses as a fallback while we keep trying the rest of the model chain for a clean one.
  let fallbackCandidate = null;
  for (const model of models) {
    // A caller with a time budget (deadline, ms timestamp) gets no more models once it's nearly
    // used up, and each request is cut at what's left - so a stuck request can't hold the whole
    // function until the platform's own timeout (an HTTP 504 the app sees as a network error).
    const left = opts?.deadline ? opts.deadline - Date.now() : null;
    if (left !== null && left < 15000) break;
    const timeoutMs = left !== null ? Math.min(opts?.timeoutMs || left, left) : opts?.timeoutMs;
    try {
      // Some models (esp. older ones) can't hold a full long trip's worth of real, named-place
      // detail in 8k tokens without the model itself truncating the day count to fit - give it
      // real headroom. Models with a lower true ceiling than this just 400 and get skipped below.
      const generationConfig = grounded
        ? { maxOutputTokens: 16384 }
        : { responseMimeType: "application/json", maxOutputTokens: 16384 };
      // Thinking-capable models (2.x+) spend part of that SAME token budget on an invisible
      // reasoning pass before writing the actual answer - for a fully-specified structured task
      // like this, that reasoning doesn't help, and eating into the budget with it is exactly
      // what made responses shrink further once search grounding turned thinking on. Turn it off
      // wherever the model supports the setting (older 1.5 models don't have it).
      // Gemini 4 takes a thinking level instead of a budget; ask for the least thinking.
      if (/^gemini-4/.test(String(model))) generationConfig.thinkingConfig = { thinkingLevel: "low" };
      else if (!String(model).includes("1.5")) generationConfig.thinkingConfig = { thinkingBudget: 0 };
      const startedAt = Date.now();
      const body = { contents: [{ role: "user", parts: [{ text: promptText }] }], generationConfig };
      if (grounded) body.tools = [groundingToolForModel(model)];
      // Through Vertex AI (functions/vertexAI.js), not the Gemini API - see the note there.
      let res = await vertexGenerate(model, body, { timeoutMs, apiKey: geminiApiKey.value().trim() });
      if (!res.ok && res.status === 400 && generationConfig.thinkingConfig) {
        // A newer model that doesn't take thinkingBudget: ask the same model again without it.
        const detail = await res.text();
        if (/thinking/i.test(detail)) {
          delete generationConfig.thinkingConfig;
          res = await vertexGenerate(model, body, { timeoutMs, apiKey: geminiApiKey.value().trim() });
        } else {
          console.error(`Gemini ${label} HTTP error (model ${model})`, res.status, detail);
          continue;
        }
      }
      if (!res.ok) {
        console.error(`Gemini ${label} HTTP error (model ${model})`, res.status, await res.text());
        continue;
      }
      const json = await res.json();
      console.log(`Gemini ${label}: ${model} answered in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
      // A thinking pass (when not disabled, or on a model where the disable isn't honored) comes
      // back as its own part flagged "thought": true - blending that reasoning text in with the
      // real answer before parsing corrupts the JSON boundary extractJson looks for, so only the
      // actual answer parts are joined.
      const raw = (json?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text).filter(Boolean).join("\n");
      if (!raw) continue;
      const parsed = extractJson(raw);
      if (!parsed) continue;
      if (!validate || validate(parsed)) return parsed;
      console.error(`Gemini ${label} response failed validation (model ${model}), trying next model`);
      if (!fallbackCandidate) fallbackCandidate = parsed;
    } catch (err) {
      console.error(`Gemini ${label} request failed (model ${model})`, err);
    }
  }
  return fallbackCandidate;
}

// The itinerary PLAN step (generateDayChunk, suggestHotelOptions, suggestAttractionOptions
// above) already grounds its real-place detail with Gemini's Google Search tool - but the
// MISSIONS built from that plan (the actual content participants see and do) went straight to
// plain OpenAI with no search of its own, so a mission could only be as specific as whatever
// place names happened to survive from the plan summary into its own retelling, rather than
// searching for mission-specific detail (an exact opening time, a dish to try there, a second
// nearby spot). Try a grounded Gemini pass first, the same way proposeItinerary prefers Gemini
// over OpenAI, and only fall back to OpenAI if Gemini comes back empty - same safety net, now
// applied to the step organizers actually complained reads shallow and ungrounded.
async function generateMissionsGrounded(systemPrompt, userPrompt, label) {
  const finalCheck = "Final language check: identify the language of the Description, not the destination. Write the experience name and every mission title, instruction and reward entirely in that language. A trip to Rome described in English must be written in English, never Italian or Spanish. Keep proper place names unchanged.";
  try {
    // Capped at 2 models (not the full GEMINI_MODELS chain) - this is a best-effort enrichment
    // on top of the OpenAI call that already reliably built missions before this existed, so it
    // must fail fast rather than spend most of the chunk's time budget on search-grounded
    // retries before ever giving OpenAI a turn. askGeminiJSON itself never throws, but this is
    // wrapped anyway so a bug here can never take down mission generation - only skip the
    // enrichment and fall through to the proven OpenAI path below.
    const data = await askGeminiJSON(`${systemPrompt}\n\n${userPrompt}\n\n${finalCheck}`, label, { grounded: true, maxModels: 3 });
    return Array.isArray(data?.flow) && data.flow.length ? data : null;
  } catch (err) {
    console.error(`Gemini mission grounding failed unexpectedly (${label}), falling back to OpenAI`, err);
    return null;
  }
}

function optionsToMissionText(options, max, urlFor, location, urlOpts) {
  const lines = options.slice(0, max).map((o, i) => {
    const name = String(o?.name || "").trim().slice(0, 100);
    const why = String(o?.why || "").trim().slice(0, 220);
    if (!name) return null;
    return `${i + 1}. ${name}${why ? ` — ${why}` : ""}\n${urlFor(name, location, urlOpts)}`;
  }).filter(Boolean);
  return lines.length ? lines.join("\n\n") : null;
}

// The group's make-up (families, adults, children and their ages, interests) shapes the choice:
// family rooms and kid-friendly facilities for young children, a base near what they came for.
function stayGroupNote({ families, adults, children, childrenAges, interests }) {
  const parts = [];
  const fams = Array.isArray(families) ? families : [];
  if (fams.length > 1) parts.push(`${fams.length} families travelling together (${fams.map((f) => `${Number(f.adults) || 0} adults + ${Number(f.children) || 0} children, ${Number(f.rooms) || 1} room(s)`).join("; ")}) - prefer places that can host all of them`);
  else if (Number(adults) || Number(children)) parts.push(`${Number(adults) || 0} adults and ${Number(children) || 0} children`);
  if (Array.isArray(childrenAges) && childrenAges.length) parts.push(`children aged ${childrenAges.join(", ")} - favour family rooms or apartments and child-friendly facilities that suit these ages (pool, play area, cots for toddlers)`);
  const interestLabels = Array.isArray(interests) ? interests.map((i) => INTEREST_LABELS[i]).filter(Boolean) : [];
  if (interestLabels.length) parts.push(`they especially care about ${interestLabels.join(", ")} - a location convenient for that`);
  return parts.length ? ` The group: ${parts.join("; ")}.` : "";
}

async function suggestHotelOptions({ location, prompt, people, duration, lang, families, adults, children, childrenAges, interests }) {
  const hotelPrompt = `Suggest 2 to 3 specific, realistic accommodation options in or near "${location}" that would suit this group: "${prompt}"${people ? ` (${people} people)` : ""}${duration ? `, staying for ${duration}` : ""}.${stayGroupNote({ families, adults, children, childrenAges, interests })} Use search to confirm each option is a real, currently operating place with a correct, findable name - never invent a plausible-sounding name you are not sure is real. For each option give that real hotel/accommodation name or a specific well-known area, and a 1-2 sentence reason it fits this exact group - practical and specific, not generic travel-blog language. Write in the same language as the group description above (detect it automatically). Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape: {"options":[{"name":"hotel or area name","why":"1-2 sentence reason"}]}`;
  const data = await askGeminiJSON(hotelPrompt, "hotel suggestion", { grounded: true });
  return Array.isArray(data?.options) ? data.options.slice(0, 3) : [];
}

async function suggestHotel({ location, prompt, people, duration, lang, startDate, endDate, adults, children, childrenAges, families, interests }) {
  const options = await suggestHotelOptions({ location, prompt, people, duration, lang, families, adults, children, childrenAges, interests });
  if (!options.length) return null;
  const stayAdults = Math.max(1, Number(adults) || Number(people) || 2);
  const stayChildren = Math.max(0, Number(children) || 0);
  const rooms = Math.max(1, Math.ceil((stayAdults + stayChildren) / 4));
  const text = optionsToMissionText(options, 3, bookingSearchUrl, location, { checkin: startDate, checkout: endDate, adults: stayAdults, children: stayChildren, childrenAges, rooms });
  if (!text) return null;
  return {
    id: `story-${Date.now()}-hotel`,
    type: "story",
    title: lang === "he" ? "היכן להתארח" : "Where to Stay",
    text,
    reward: "",
    points: 0,
  };
}

const INTEREST_LABELS = {
  nature: "Nature & Outdoors",
  museums: "Museums & Culture",
  food: "Food & Dining",
  shopping: "Shopping",
  adventure: "Adventure & Extreme sports",
  kids: "Kid-Friendly activities",
  nightlife: "Nightlife & Entertainment",
  relaxation: "Relaxation & Wellness",
};

async function suggestAttractionOptions({ location, prompt, people, duration, lang, interests, childrenAges }) {
  const interestLabels = Array.isArray(interests) ? interests.map((i) => INTEREST_LABELS[i]).filter(Boolean) : [];
  const kidsNote = Array.isArray(childrenAges) && childrenAges.length ? ` The group includes children aged ${childrenAges.join(", ")} - include a mix of options that work for both the kids and the adults, not only one or the other.` : "";
  const attrPrompt = `Suggest 3 to 4 specific, real attractions or activities in or near "${location}" that would suit this group: "${prompt}"${people ? ` (${people} people)` : ""}${duration ? `, over ${duration}` : ""}.${interestLabels.length ? ` The group specifically wants to focus on these categories: ${interestLabels.join(", ")} - prioritize real options that match those categories over generic sightseeing.` : ""}${kidsNote} Use search to confirm each option is a real, currently operating place with a correct, findable name - never invent a plausible-sounding name you are not sure is real. For each, give that real attraction or activity name and a 1-2 sentence reason it fits this exact group - their ages, interests, and any dietary/religious/accessibility needs mentioned - practical and specific, not generic travel-blog language. Write in the same language as the group description above (detect it automatically). Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape: {"options":[{"name":"attraction or activity name","why":"1-2 sentence reason"}]}`;
  const data = await askGeminiJSON(attrPrompt, "attraction suggestion", { grounded: true });
  return Array.isArray(data?.options) ? data.options.slice(0, 4) : [];
}

async function suggestAttractions({ location, prompt, people, duration, lang, interests, childrenAges }) {
  const options = await suggestAttractionOptions({ location, prompt, people, duration, lang, interests, childrenAges });
  if (!options.length) return null;
  const text = optionsToMissionText(options, 4, mapsSearchUrl, location);
  if (!text) return null;
  return {
    id: `story-${Date.now()}-attractions`,
    type: "story",
    title: lang === "he" ? "מה לעשות" : "Things to Do",
    text: text.slice(0, 1400),
    reward: "",
    points: 0,
  };
}

// Attractions are always a group poll: participants mark whichever ones they're excited about
// (any number), the organizer sees the tally and confirms the final picks in Runtime, and only
// then does the mission resolve for everyone - see organizerDecides handling in Participant.js.
function attractionsPollMission(selected, location, lang) {
  const options = (Array.isArray(selected) ? selected : []).slice(0, 6).map((o, i) => {
    const name = String(o?.name || "").trim().slice(0, 100);
    if (!name) return null;
    return { id: `attr-${i}`, name, why: String(o?.why || "").trim().slice(0, 220), url: mapsSearchUrl(name, location) };
  }).filter(Boolean);
  if (!options.length) return null;
  return {
    id: `story-${Date.now()}-attractionspoll-${Math.random().toString(36).slice(2, 7)}`,
    type: "story",
    title: lang === "he" ? "מה נעשה?" : "What should we do?",
    text: lang === "he"
      ? "הצביעו על האטרקציות שהכי מעניינות אתכם - אפשר לבחור כמה שרוצים. המארגן יאשר את הבחירה הסופית, ומשם ממשיכים."
      : "Vote for the attractions you're most excited about - pick as many as you like. The organizer will confirm the final picks, and then everyone continues.",
    reward: "",
    points: 0,
    isAttractionsPoll: true,
    organizerDecides: true,
    options,
    // location is the whole trip's combined string for a multi-destination trip (e.g.
    // "Phuket, Khao Lak, Krabi") - tagging this trip-wide poll with that whole string as its
    // "destination" made every downstream destination-grouping (the route map, the journey
    // path) treat it as its own bogus extra stop. Only tag it when it's genuinely one place.
    destination: String(location || "").includes(",") ? "" : (location || ""),
  };
}

function hotelMissionFromSelection(selected, location, lang, opts, destinationLabel, candidates) {
  if (!selected) return null;
  const baseText = optionsToMissionText([selected], 1, bookingSearchUrl, location, opts);
  const familyLinks=(opts?.families||[]).map(f=>`${f.name} (${f.adults}+${f.children}, ${f.rooms} ${lang==="he"?"חדרים":"rooms"}): ${familiesDomain.familyBookingUrl(f,[selected.name,location].filter(Boolean).join(", "),opts.checkin,opts.checkout)}`).join("\n");
  const text=baseText+(familyLinks?"\n\n"+familyLinks:"");
  if (!text) return null;
  // Even though the organizer already picked one hotel during planning, keep the other
  // suggestions they saw as poll options - participants can still vote for one of those, or
  // write in their own, and the organizer makes the final call in Runtime (see Participant.js).
  const options = (Array.isArray(candidates) ? candidates : []).slice(0, 4).map((c, i) => {
    const name = String(c?.name || "").trim().slice(0, 100);
    if (!name) return null;
    return { id: `loc-${i}`, name, why: String(c?.why || "").trim().slice(0, 220), url: bookingSearchUrl(name, location, opts) };
  }).filter(Boolean);
  return {
    id: `story-${Date.now()}-hotel-${Math.random().toString(36).slice(2, 7)}`,
    type: "story",
    title: destinationLabel
      ? (lang === "he" ? `היכן להתארח ב${destinationLabel}` : `Where to Stay in ${destinationLabel}`)
      : (lang === "he" ? "היכן להתארח" : "Where to Stay"),
    text,
    reward: "",
    points: 0,
    // The organizer already picked this hotel during planning - participants only need to see
    // it, not "complete" it like a real task. organizerDecides makes them wait until the
    // organizer confirms it in Runtime, then everyone advances together (see Participant.js).
    organizerDecides: true,
    isHotel: true,
    hotel: String(selected.name || "").slice(0, 120),
    destination: destinationLabel || location || "",
    ...(options.length ? { options } : {}),
  };
}

// The organizer chose "let the group vote" instead of picking one hotel - this becomes the
// experience's first mission, but it's not something each participant completes on their own:
// they vote, the organizer makes the final call in Runtime, and the journey only continues
// once that decision lands (see organizerDecides handling in Participant.js/Runtime.js).
function hotelPollMission(candidates, location, lang, opts, destinationLabel) {
  const options = (Array.isArray(candidates) ? candidates : []).slice(0, 4).map((c, i) => {
    const name = String(c?.name || "").trim().slice(0, 100);
    if (!name) return null;
    return { id: `loc-${i}`, name, why: String(c?.why || "").trim().slice(0, 220), url: bookingSearchUrl(name, location, opts) };
  }).filter(Boolean);
  if (options.length < 2) return null;
  return {
    id: `story-${Date.now()}-locationpoll-${Math.random().toString(36).slice(2, 7)}`,
    type: "story",
    title: destinationLabel
      ? (lang === "he" ? `איפה נתארח ב${destinationLabel}?` : `Where should we stay in ${destinationLabel}?`)
      : (lang === "he" ? "איפה נתארח?" : "Where should we stay?"),
    text: lang === "he"
      ? `יש כמה אפשרויות מגורים${destinationLabel ? ` ב${destinationLabel}` : " לטיול הזה"}. הצביעו על מה שאתם מעדיפים - המארגן יקבל את ההחלטה הסופית, ומשם יוצאים למסע.`
      : `There are a few accommodation options${destinationLabel ? ` in ${destinationLabel}` : " for this trip"}. Vote for the one you'd prefer - the organizer will make the final call, and the journey begins from there.`,
    reward: "",
    points: 0,
    isLocationPoll: true,
    isHotel: true,
    organizerDecides: true,
    options,
    destination: destinationLabel || location || "",
    // Runtime uses this metadata to place the poll beside the relevant destination/day.
    isDestinationPoll: true,
  };
}

// Shared by the single-call itinerary prompt (short/simple trips) and the per-chunk prompt
// (long trips - see generateDayChunk) so both ask for the same quality of day plan.
const DAY_PLAN_RULES = `Each day's summary must be a real, walkable day plan built from REAL, findable places near that day's destination. You have search available - use it for every day to find and confirm actual named neighborhoods, beaches, cafes, restaurants and attractions near that specific destination, rather than writing from memory alone. Only name a place you are confident is real and correctly spelled; if you are not sure a place is real, search for an alternative instead of guessing:
- Morning: name a specific real place to start (an actual named beach, viewpoint, market or neighborhood - not "a nice beach" or "explore the area"), plus a specific named cafe or breakfast spot actually worth visiting there.
- Midday: phrase an actual decision the group faces - keep going to a second nearby real place, or head back to rest - naming that second place specifically, not "continue exploring."
- Evening: name a specific real restaurant, promenade or activity to close the day.
A reader should finish one day's summary knowing roughly where they're physically going and what they're doing across most of the day, with real, searchable names - never a vague summary like "explore the beaches of X" with no specific place named. Write 2 to 4 sentences per day.
If children's ages are given, every day must include something the kids will enjoy (a playground, aquarium, kid-friendly beach) alongside something for the adults (a market, viewpoint, restaurant) - never make a whole day purely one or the other.`;

const ITINERARY_SYSTEM_PROMPT = `You plan the outline of an interactive real-world experience for an app called Morivo, used for family trips, birthdays, team building, school outings and similar events. This is a PLANNING step, shown to the organizer for review and approval BEFORE the app builds the actual interactive missions - so give a clear, specific outline, not finished missions.

Given a free-text description, break the experience into an ordered sequence of parts. If it is a multi-day trip, each part is one calendar day (in order, starting at 1) - the number of parts must equal the number of days, however many days that is - never stop partway through and skip to the end. Otherwise (a single-sitting event), break it into 3 to 5 parts representing the natural arc of that one sitting (an opening/arrival, one or two main phases, a closing/payoff) - never label these as calendar days.

For each part, write a short specific title (e.g. "Day 1 - Arrival & Shibuya" for a trip day, or "The Opening Challenge" for a single-sitting phase - translated into the description's language).

If the trip has multiple named destinations, visited in a given order: assign each day to exactly one destination, and cover the destinations as one contiguous block per destination, strictly in the order given - once the plan has moved on to a later destination, never schedule a day back at an earlier one, and never introduce a transit or layover city as its own day or as the setting for the closing day. The very last day of the trip must take place in, and depart from, the last destination in the given list - not an earlier stop the group already left.

For a multi-day trip, ${DAY_PLAN_RULES}

Respond in the same language the description is written in - detect it automatically. Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape:
{"name": "short experience title", "plan": [{"step": 1, "title": "short specific title", "summary": "a real day plan as described above, or 1-2 sentences for a single-sitting part", "destination": "only when the trip has multiple named destinations - the exact destination name this day belongs to, copied exactly from the given destination list"}]}`;

// Long, multi-day trips are exactly where a single generation call becomes unreliable - real,
// grounded per-day detail across many days (and, for a multi-destination trip, keeping every
// day's destination in strict order) is a lot to ask one response to get completely right, and
// in practice models were quietly under- or over-shooting the day count and drifting destination
// order instead. This generates ONE small, easy-to-get-right chunk of the trip (either one
// destination's full stay, or a several-day batch of a single-destination trip) - the caller
// stitches chunks together and renumbers steps itself, so the total day count and destination
// order are correct by construction instead of depending on the model counting/ordering right
// across one huge request.
async function generateDayChunk({ prompt, type, lang, destination, dayCount, startDay, totalDays, people, peopleDetails, childrenAges, interests }) {
  const sys = `You write one contiguous chunk of a longer real-world trip itinerary for an app called Morivo, used for family trips and similar multi-day events. This is a PLANNING step, shown to the organizer for review before the app builds interactive missions - give a clear, specific day-by-day outline, not finished missions.

${DAY_PLAN_RULES}

Respond in the same language the description is written in - detect it automatically. Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape:
{"plan": [{"title": "short specific title translated into the description's language, e.g. \\"Day ${startDay} - Arrival & Shibuya\\"", "summary": "the real day plan described above"}]}`;

  const userPrompt = [
    `Description: ${prompt}`,
    `Required output language: ${LANG_NAMES[lang] || "the language of the description"}. The destination country does not determine the language.`,
    type ? `Experience type: ${type}` : null,
    destination ? `This chunk covers ONLY the "${destination}" leg of the trip - do not write about any other destination.` : null,
    `This chunk is trip day ${startDay}${dayCount > 1 ? ` through day ${startDay + dayCount - 1}` : ""} of ${totalDays} total days. Produce EXACTLY ${dayCount} day-part${dayCount > 1 ? "s" : ""} for this chunk, in order - not more, not fewer.`,
    people ? `Participants: ${people}` : null,
    peopleDetails && String(peopleDetails).trim() ? `Who's joining (names, ages, relationships): ${String(peopleDetails).trim().slice(0, 600)}` : null,
    Array.isArray(childrenAges) && childrenAges.length ? `Children's ages on this trip: ${childrenAges.join(", ")} - every day must work for them alongside the adults, as described above.` : null,
    Array.isArray(interests) && interests.length ? `The group is especially interested in: ${interests.map((i) => INTEREST_LABELS[i] || i).join(", ")} - favor these over generic sightseeing.` : null,
  ].filter(Boolean).join("\n");

  const data = await askGeminiJSON(`${sys}\n\n${userPrompt}`, `itinerary chunk (${destination || `day ${startDay}`})`, { grounded: true });
  let parts = Array.isArray(data?.plan) ? data.plan : [];
  // Guarantee exactly the requested count no matter what the model returned - pad a short
  // response with a plain continuation day, trim a long one - so the trip's total day count is
  // always correct by construction, never dependent on the model counting right across a request.
  if (parts.length > dayCount) parts = parts.slice(0, dayCount);
  while (parts.length < dayCount) {
    const dayNum = startDay + parts.length;
    parts.push({
      title: destination ? `Day ${dayNum} - ${destination}` : `Day ${dayNum}`,
      summary: destination
        ? (lang === "he" ? `יום נוסף ב${destination} - זמן פנוי לחקור בקצב שלכם.` : `A free day in ${destination} - explore at your own pace.`)
        : (lang === "he" ? "יום פנוי בטיול - זמן לחקור בקצב שלכם." : "A free day on the trip - explore at your own pace."),
    });
  }
  return parts.map((p, i) => ({
    title: String(p.title || (destination ? destination : `Day ${startDay + i}`)).slice(0, 120),
    summary: String(p.summary || "").slice(0, 400),
    ...(destination ? { destination } : {}),
  }));
}

// A long, multi-destination trip chunks into several parallel grounded Gemini calls (see
// CHUNK_THRESHOLD below), and askGeminiJSON falls back serially through up to 5 models on any
// failure - a chunk that needs 2-3 of those tries before one succeeds easily passes a minute,
// and the whole call is only as fast as its slowest chunk. 120s was tuned against short trips
// and silently failed every 20+ day trip organizers tried, reading as "it just doesn't do long
// trips" rather than a timeout. Raised with headroom; the client call below must match.
async function proposeItineraryHandler(request, internal = {}) {
  if (!isAccount(request.auth)) throw new HttpsError("unauthenticated", ACCOUNT_NEEDED);

  const { families = [], prompt, type, location, duration, people, peopleDetails, lang, multiDay, needsHotel, interests, startDate, endDate, adults, children, childrenAges, destinations, destinationNights, car } = (()=>{try{return familiesDomain.withFamilyRequest(request.data||{})}catch(e){throw new HttpsError("invalid-argument",e.message)}})();

  if (!prompt || !String(prompt).trim()) {
    throw new HttpsError("invalid-argument", "A description of the experience is required.");
  }
  if (multiDay && (parseDayCount(duration) || 0) > plans.MAX_TRIP_DAYS) {
    throw new HttpsError("invalid-argument", `Trips can be planned for up to ${plans.MAX_TRIP_DAYS} days.`);
  }
  if (!internal.skipQuota) await consumeAiQuota(admin, request.auth, "plan", lang);
  // A free sample (functions/plans.js) gets its first parts only, with no hotel suggestions.
  const sample = !internal.full && sampleRequested(request);

  // Multiple named destinations (e.g. "Tokyo, Kyoto, Osaka") means one hotel choice per
  // destination rather than a single whole-trip hotel list - see hotelsByDestination below.
  const destList = Array.isArray(destinations) ? destinations.map((d) => String(d || "").trim()).filter(Boolean).slice(0, 6) : [];
  const multiDestination = destList.length > 1;
  const normDest = (s) => String(s).toLocaleLowerCase().trim().replace(/[\s\-–_]+/g, "");
  const destOrder = destList.map(normDest);
  // Catches the exact failure mode organizers reported: the model schedules a day back at a
  // destination the trip already moved past (e.g. a "layover" day re-visiting an earlier city
  // right before the flight home) instead of strictly following the given visiting order.
  function planRespectsDestinationOrder(plan) {
    if (destOrder.length < 2 || !Array.isArray(plan)) return true;
    let maxIndexSeen = -1;
    for (const step of plan) {
      const idx = destOrder.indexOf(normDest(step?.destination || ""));
      if (idx === -1) continue;
      if (idx < maxIndexSeen) return false;
      maxIndexSeen = Math.max(maxIndexSeen, idx);
    }
    return true;
  }

  const userPrompt = [
    `Description: ${prompt}`,
    `Required output language for the title and every part: ${LANG_NAMES[lang] || "the language of the description"}. The destination country does not determine the language.`,
    type ? `Experience type: ${type}` : null,
    location ? `Location: ${location}` : null,
    multiDestination ? `The trip visits these destinations, in this exact order, each exactly once: ${destList.join(", ")}. Assign each day's "destination" field one of these exact names, cover them in this order with no going back, and name the destination in each part's title too.` : null,
    duration ? `Duration: ${duration}` : null,
    people ? `Participants: ${people}` : null,
    peopleDetails && String(peopleDetails).trim() ? `Who's joining (names, ages, relationships): ${String(peopleDetails).trim().slice(0, 600)}` : null,
    Array.isArray(childrenAges) && childrenAges.length ? `Children's ages on this trip: ${childrenAges.join(", ")} - every day must work for them alongside the adults, as described above.` : null,
    multiDay ? `This is a multi-day trip - one part per calendar day, in order, for every day of the trip.` : `This is a single-sitting experience - 3 to 5 parts representing its arc, not calendar days.`,
    multiDay ? dayCountInstruction(duration) : null,
  ].filter(Boolean).join("\n");

  // "Also find me a car" (functions/carRental.js): rental options for the organizer's needs, each
  // with a search link carrying the pickup place and dates.
  const carRequest = !sample && car ? carRental.normalizeCarRequest(car, { startDate, endDate, place: destList[0] || location }) : null;
  const carPromise = carRequest?.pickupPlace
    ? askGeminiJSON(carRental.carPrompt(carRequest, { prompt, people }), "car rental", { grounded: true }).then((d) => carRental.cleanCarOptions(d?.options, carRequest)).catch(() => [])
    : Promise.resolve([]);
  const attractionsPromise = (location && !sample) ? suggestAttractionOptions({ location, prompt, people, duration, lang, interests, childrenAges }) : Promise.resolve([]);
  const hotelPromise = sample ? Promise.resolve(multiDestination ? destList.map(() => []) : [])
    : multiDestination
    ? (needsHotel ? Promise.all(destList.map((d) => suggestHotelOptions({ location: d, prompt, people, duration, lang, families, adults, children, childrenAges, interests }))) : Promise.resolve(null))
    : (needsHotel && location) ? suggestHotelOptions({ location, prompt, people, duration, lang, families, adults, children, childrenAges, interests }) : Promise.resolve([]);

  const totalDays = multiDay ? parseDayCount(duration) : null;
  // How many days each destination gets: the nights the organizer set per destination in the
  // wizard (functions/stays.js - a transfer day belongs to the destination being left), or an
  // even split of the nights. Only when it adds up to the trip's own day count.
  const destinationSpans = (() => {
    if (!multiDestination || !totalDays) return null;
    const nightsMap = destinationNights && typeof destinationNights === "object" ? destinationNights : null;
    const spans = stays.destinationDaySpans({ startDate, endDate, destinations: destList, destinationNights: nightsMap, flow: [] });
    if (spans.length !== destList.length) return null;
    const days = spans.map((sp, i) => (i === 0 ? sp.nights + 1 : sp.nights));
    if (days.reduce((a, b) => a + b, 0) !== totalDays) return null;
    let from = 1;
    return spans.map((sp, i) => { const out = { ...sp, dayCount: days[i], fromDay: from, toDay: from + days[i] - 1 }; from += days[i]; return out; });
  })();
  const destinationOfDay = (day) => destinationSpans?.find((sp) => sp.dayCount > 0 && day >= sp.fromDay && day <= sp.toDay)?.destination || null;
  const planPrompt = destinationSpans
    ? `${userPrompt}\nDays per destination (follow exactly): ${destinationSpans.filter((sp) => sp.dayCount > 0).map((sp) => `${sp.destination}: ${sp.fromDay === sp.toDay ? `day ${sp.fromDay}` : `days ${sp.fromDay}-${sp.toDay}`}`).join("; ")}.`
    : userPrompt;
  // Beyond about 10 days, a single generation call is exactly where day count and destination
  // order became unreliable in practice (see generateDayChunk above) - chunk those instead.
  const CHUNK_THRESHOLD = 10;

  let data;
  if (multiDay && totalDays && totalDays > CHUNK_THRESHOLD) {
    const chunkSpecs = multiDestination
      ? (destinationSpans
        ? destinationSpans.filter((sp) => sp.dayCount > 0).map((sp) => ({ destination: sp.destination, dayCount: sp.dayCount }))
        : destList.map((d, i, arr) => ({ destination: d, dayCount: splitDaysEvenly(totalDays, arr.length)[i] })))
      : splitDaysEvenly(totalDays, Math.ceil(totalDays / 6)).map((dayCount) => ({ destination: null, dayCount }));
    let nextStartDay = 1;
    const chunkPromises = chunkSpecs.map((spec) => {
      const startDay = nextStartDay;
      nextStartDay += spec.dayCount;
      return generateDayChunk({ prompt, type, lang, destination: spec.destination, dayCount: spec.dayCount, startDay, totalDays, people, peopleDetails, childrenAges, interests });
    });
    // Unlike the short-trip branch below, generateDayChunk has no OpenAI fallback of its own
    // (askGeminiJSON never throws, but a chunk can still reject the function's own promise on a
    // genuine bug) - without this try/catch, a rejection here skipped our own HttpsError entirely
    // and surfaced as Firebase's generic "internal" error with no detail at all.
    try {
      const chunkResults = await Promise.all(chunkPromises);
      data = { name: null, plan: chunkResults.flat().map((p, i) => ({ step: i + 1, ...p })) };
    } catch (err) {
      console.error("Itinerary chunk generation failed", err);
      throw new HttpsError("unavailable", aiUnavailableMessage(err));
    }
  } else {
    // Gemini has the real-world geographic grounding this needs (actual beaches, cafes,
    // restaurants) - it's already relied on for that in suggestHotelOptions/suggestAttractionOptions
    // above. Fall back to OpenAI only if Gemini comes back empty, so this stays as reliable as before.
    // The whole plan has to answer within the function's 300 seconds: Gemini (grounded) gets up to
    // 170s across its models, the OpenAI fallback what's left, each request with its own timeout.
    const planStart = Date.now();
    data = await askGeminiJSON(`${ITINERARY_SYSTEM_PROMPT}\n\n${planPrompt}`, "itinerary plan", {
      grounded: true, deadline: planStart + 170000, timeoutMs: 90000,
      validate: multiDestination ? (d) => planRespectsDestinationOrder(d?.plan) : undefined,
    });
    if (!data || !Array.isArray(data.plan) || data.plan.length === 0) {
      const client = new OpenAI({ apiKey: openaiApiKey.value().trim(), timeout: Math.max(30000, 280000 - (Date.now() - planStart)), maxRetries: 0 });
      let completion;
      try {
        completion = await client.chat.completions.create({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: ITINERARY_SYSTEM_PROMPT },
            { role: "user", content: planPrompt },
          ],
          response_format: { type: "json_object" },
          temperature: 0.6,
          max_tokens: 16000,
        });
        data = JSON.parse(completion.choices[0].message.content);
        if (multiDestination && !planRespectsDestinationOrder(data?.plan)) {
          console.error("Itinerary fallback (OpenAI) also violated destination order - using it anyway, nothing better available");
        }
      } catch (err) {
        console.error("Itinerary request failed (Gemini and OpenAI both unavailable)", err);
        throw new HttpsError("unavailable", aiUnavailableMessage(err));
      }
    }
  }
  if (!data || !Array.isArray(data.plan) || data.plan.length === 0) {
    throw new HttpsError("internal", "The AI returned an unexpected itinerary shape.");
  }

  const [attractionOptions, hotelOptions, carOptions] = await Promise.all([attractionsPromise, hotelPromise, carPromise]);

  const stayAdults = Math.max(1, Number(adults) || Number(people) || 2);
  const stayChildren = Math.max(0, Number(children) || 0);
  const rooms = Math.max(1, Math.ceil((stayAdults + stayChildren) / 4));
  const hotelUrlOpts = { families, checkin: startDate, checkout: endDate, adults: stayAdults, children: stayChildren, childrenAges, rooms };

  // A sample shows its first parts only, plus how many more the full version plans.
  // With the organizer's days per destination, each day is in the destination they set for it,
  // whatever the AI wrote.
  const fullPlan = data.plan.slice(0, 45).map((p, i) => {
    const dest = destinationOfDay(Number.isFinite(Number(p?.step)) ? Number(p.step) : i + 1);
    return dest ? { ...p, destination: dest } : p;
  });
  return {
    ...(sample ? { sample: true, lockedParts: Math.max(0, fullPlan.length - plans.SAMPLE_MISSION_LIMIT) } : {}),
    name: String(data.name || prompt).slice(0, 120),
    plan: (sample ? plans.samplePlan(fullPlan) : fullPlan).map((p, i) => ({
      step: Number.isFinite(Number(p.step)) ? Number(p.step) : i + 1,
      title: String(p.title || "").slice(0, 120),
      summary: String(p.summary || "").slice(0, 400),
      ...(multiDestination ? { destination: String(p.destination || "").slice(0, 100) } : {}),
    })),
    ...(carRequest ? { cars: carOptions || [], carRequest } : {}),
    attractions: attractionOptions.map((o) => ({
      name: String(o?.name || "").slice(0, 100),
      why: String(o?.why || "").slice(0, 220),
      url: mapsSearchUrl(o?.name, location),
    })),
    ...(sample ? {} : multiDestination
      ? {
        hotelsByDestination: destList.map((d, i) => ({
          destination: d,
          options: (hotelOptions[i] || []).map((o) => ({
            name: String(o?.name || "").slice(0, 100),
            why: String(o?.why || "").slice(0, 220),
            url: bookingSearchUrl(o?.name, d, { ...hotelUrlOpts, destination: d }),
          })),
        })),
      }
      : {
        hotels: (hotelOptions || []).map((o) => ({
          name: String(o?.name || "").slice(0, 100),
          why: String(o?.why || "").slice(0, 220),
          url: bookingSearchUrl(o?.name, location, hotelUrlOpts),
        })),
      }),
  };
}
exports.proposeItinerary = onCall({ secrets: [openaiApiKey, geminiApiKey], ...CALLABLE, timeoutSeconds: 300 }, (request) => proposeItineraryHandler(request));

// Same reasoning as proposeItinerary above - a long trip's mission-building step chunks into
// several parallel calls too (see MISSION_CHUNK_THRESHOLD below), each now also trying grounded
// Gemini before falling back to OpenAI, so it needs the same kind of headroom.
// `internal.full` (completeExperience) builds the whole experience even in sample mode and skips
// the AI quota - the organizer already paid for it.
async function generateExperienceHandler(request, internal = {}) {
  if (!isAccount(request.auth)) throw new HttpsError("unauthenticated", ACCOUNT_NEEDED);

  const { families = [], prompt, type, location, duration, people, peopleDetails, adults, children, childrenAges, lang, multiDay, needsHotel, interests, startDate, endDate, approvedItinerary: approvedInput } = (()=>{try{return familiesDomain.withFamilyRequest(request.data||{})}catch(e){throw new HttpsError("invalid-argument",e.message)}})();

  if (!prompt || !String(prompt).trim()) {
    throw new HttpsError("invalid-argument", "A description of the experience is required.");
  }
  if (!internal.skipQuota) await consumeAiQuota(admin, request.auth, "generate", lang);
  // A free sample: only its first missions, built from the first approved parts, no hotel or
  // attractions missions (functions/plans.js).
  const sample = !internal.full && sampleRequested(request);
  const approvedItinerary = sample && approvedInput
    ? { name: approvedInput.name, plan: plans.samplePlan(approvedInput.plan), selectedAttractions: [] }
    : approvedInput;

  const client = new OpenAI({ apiKey: openaiApiKey.value().trim() });

  const hasApprovedPlan = approvedItinerary && Array.isArray(approvedItinerary.plan) && approvedItinerary.plan.length > 0;

  const userPrompt = [
    `Description: ${prompt}`,
    `Required output language for every name, title, instruction and reward: ${LANG_NAMES[lang] || "the language of the description"}. The destination country does not determine the language.`,
    type ? `Experience type: ${type}` : null,
    location ? `Location: ${location}` : null,
    duration ? `Duration: ${duration}` : null,
    people ? `Participants: ${people}` : null,
    peopleDetails && String(peopleDetails).trim() ? `Who's joining (names, ages, relationships): ${String(peopleDetails).trim().slice(0, 600)}` : null,
    Array.isArray(childrenAges) && childrenAges.length ? `Children's ages on this trip: ${childrenAges.join(", ")} - use these to pick age-appropriate activities and balance each day between kids and adults.` : null,
    Array.isArray(interests) && interests.length ? `The group is especially interested in: ${interests.map((i) => INTEREST_LABELS[i] || i).join(", ")} - favor missions built around these over generic sightseeing.` : null,
    needsHotel === false ? `The group already has accommodation booked - do not suggest or ask about where to stay.` : null,
    multiDay ? `This is a multi-day trip - structure the missions across the days as described above, not a single sitting.` : null,
    (multiDay && !sample) ? dayCountInstruction(duration) : null,
    hasApprovedPlan
      ? `The organizer already reviewed and approved this exact outline - build missions that follow it part by part, in this order, do not invent a different structure, skip a part, or move a day to a different destination than the one given for it:\n${approvedItinerary.plan.map((p) => `${p.step}. ${p.title}${p.destination ? ` [${p.destination}]` : ""} - ${p.summary}`).join("\n")}`
      : null,
    `Write "name", and every mission's "title", "text" and "reward", in the same language the Description above is written in - detect it automatically, it can be any language (Hebrew, English, Arabic, French, Spanish, German, Russian, or any other). Use natural, native-sounding phrasing for that language and its culture, not a literal translation. Only if the Description is too short or ambiguous to confidently detect a language, default to ${lang === "he" ? "Hebrew" : "English"}.`,
    sample ? `This is a short FREE PREVIEW of the experience: write exactly ${plans.SAMPLE_MISSION_LIMIT} mission${plans.SAMPLE_MISSION_LIMIT === 1 ? "" : "s"} in total - the opening of the journey only, as an example of what a Morivo mission feels like. Do not cover the rest of the trip and do not write a closing or farewell mission.` : PUZZLE_OPENING_INSTRUCTION,
  ].filter(Boolean).join("\n");

  // When the organizer already picked specific attractions/hotel in the planning-review step,
  // build those missions directly from that exact selection instead of asking the AI again -
  // what they approved is what they get, not a fresh re-roll.
  const hotelUrlOpts = { families, checkin: startDate, checkout: endDate, adults: Math.max(1, Number(adults) || Number(people) || 2), children: Math.max(0, Number(children) || 0), childrenAges, rooms: Math.max(1, Math.ceil((Math.max(1, Number(adults) || Number(people) || 2) + Math.max(0, Number(children) || 0)) / 4)) };
  // A multi-destination trip approves one hotel choice per destination (selectedHotels) instead
  // of a single whole-trip hotel (selectedHotel) - each becomes its own "Where to Stay in X"
  // mission rather than one shared mission for the whole journey.
  const hotelMissionsPromise = sample ? Promise.resolve([]) : hasApprovedPlan
    ? Promise.resolve(Array.isArray(approvedItinerary.selectedHotels)
        ? approvedItinerary.selectedHotels.map((sel) => sel?.hotel?.poll
            ? hotelPollMission(sel.hotel.candidates, sel.destination, lang, { ...hotelUrlOpts, destination: sel.destination }, sel.destination)
            : hotelMissionFromSelection(sel?.hotel, sel.destination, lang, { ...hotelUrlOpts, destination: sel.destination }, sel.destination, sel?.hotel?.candidates)).filter(Boolean)
        : [approvedItinerary.selectedHotel?.poll
            ? hotelPollMission(approvedItinerary.selectedHotel.candidates, location, lang, hotelUrlOpts)
            : hotelMissionFromSelection(approvedItinerary.selectedHotel, location, lang, hotelUrlOpts, undefined, approvedItinerary.selectedHotel?.candidates)].filter(Boolean))
    : (needsHotel && location) ? suggestHotel({ location, prompt, people, duration, lang, startDate, endDate, adults, children, childrenAges, families, interests }).then((m) => m ? [m] : []) : Promise.resolve([]);
  const attractionsMissionPromise = sample ? Promise.resolve(null) : hasApprovedPlan
    ? Promise.resolve(attractionsPollMission(approvedItinerary.selectedAttractions, location, lang))
    : (multiDay && location) ? suggestAttractions({ location, prompt, people, duration, lang, interests, childrenAges }) : Promise.resolve(null);

  // A short approved plan can safely be turned into missions in one call; a long one hits the
  // exact same single-huge-call reliability problem proposeItinerary's plan step had (mission
  // text is if anything more verbose per day than a plan summary) - chunk it the same way: split
  // the approved plan into groups (consecutive same-destination runs when the plan has them,
  // otherwise fixed day-batches) and build each group's missions with its own call. The day
  // count is guaranteed by the approved plan itself (already exactly right, thanks to that same
  // chunking fix), never re-decided by this step.
  const MISSION_CHUNK_THRESHOLD = 10;

  function groupPlanForMissionChunks(plan) {
    const hasDestinations = plan.some((p) => p.destination);
    const groups = [];
    if (hasDestinations) {
      for (const p of plan) {
        const key = p.destination || "";
        const g = groups[groups.length - 1];
        if (g && g.key === key) g.steps.push(p);
        else groups.push({ key, steps: [p] });
      }
    } else {
      const batchSize = 6;
      for (let i = 0; i < plan.length; i += batchSize) groups.push({ key: "", steps: plan.slice(i, i + batchSize) });
    }
    return groups.map((g) => g.steps);
  }

  async function generateMissionChunk(planSteps, isFirst, isLast) {
    const chunkPrompt = [
      `Description: ${prompt}`,
      `Required output language for every name, title, instruction and reward: ${LANG_NAMES[lang] || "the language of the description"}. The destination country does not determine the language.`,
      type ? `Experience type: ${type}` : null,
      people ? `Participants: ${people}` : null,
      peopleDetails && String(peopleDetails).trim() ? `Who's joining (names, ages, relationships): ${String(peopleDetails).trim().slice(0, 600)}` : null,
      Array.isArray(childrenAges) && childrenAges.length ? `Children's ages on this trip: ${childrenAges.join(", ")} - use these to pick age-appropriate activities and balance each day between kids and adults.` : null,
      Array.isArray(interests) && interests.length ? `The group is especially interested in: ${interests.map((i) => INTEREST_LABELS[i] || i).join(", ")} - favor missions built around these over generic sightseeing.` : null,
      needsHotel === false ? `The group already has accommodation booked - do not suggest or ask about where to stay.` : null,
      `This is one part of a longer ${approvedItinerary.plan.length}-day trip - keep most days lean (their opener plus at most one more mission) rather than several missions per day, so the whole trip's total mission count stays manageable.`,
      `Build missions for ONLY these approved day-parts, in this exact order, one per day-part - do not invent a different structure, skip a part, merge parts together, or move a day to a different destination than the one given for it:\n${planSteps.map((p) => `${p.step}. ${p.title}${p.destination ? ` [${p.destination}]` : ""} - ${p.summary}`).join("\n")}`,
      isFirst ? PUZZLE_OPENING_INSTRUCTION : `This chunk is NOT the start of the trip - the journey already began before it, so do not write an opening "welcome"/hook mission here.`,
      isLast
        ? `This chunk IS the end of the trip - every day-part listed above must still get its own day-opener mission (never skip or shorten the last one just because it's last), and after the very last day-part's missions, add one closing/farewell mission that pays off the whole trip's theme.`
        : `This chunk is NOT the end of the trip - more days follow after it, so do not write a closing/farewell/"the trip is over" mission here.`,
      `Write "name", and every mission's "title", "text" and "reward", in the same language the Description above is written in - detect it automatically, it can be any language (Hebrew, English, Arabic, French, Spanish, German, Russian, or any other). Use natural, native-sounding phrasing for that language and its culture, not a literal translation. Only if the Description is too short or ambiguous to confidently detect a language, default to ${lang === "he" ? "Hebrew" : "English"}.`,
    ].filter(Boolean).join("\n");

    let data = await generateMissionsGrounded(SYSTEM_PROMPT, chunkPrompt, `mission chunk (steps ${planSteps.map((p) => p.step).join(",")})`);
    if (!data) {
      const completion = await client.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: chunkPrompt },
          { role: "system", content: "Final language check: identify the language of the Description, not the destination. Write the experience name and every mission title, instruction and reward entirely in that language. A trip to Rome described in English must be written in English, never Italian or Spanish. Keep proper place names unchanged." },
        ],
        response_format: { type: "json_object" },
        temperature: 0.6,
        max_tokens: 16000,
      });
      data = JSON.parse(completion.choices[0].message.content);
    }
    const rawFlow = Array.isArray(data?.flow) ? data.flow : [];
    // Every step in this chunk shares one destination (see groupPlanForMissionChunks) - tag it
    // onto every mission this chunk writes, rather than leaving the route map to guess the
    // destination by matching words in the mission's own title/text against the destination
    // list. That text-matching fallback is exactly what produced the bug organizers reported: a
    // mission whose text happened to mention the country name, not the specific city it belongs
    // to, got grouped under the wrong (or an overly broad) stop, or fell through to day-based
    // grouping entirely when nothing matched.
    const chunkDestination = planSteps.find((p) => p.destination)?.destination || null;
    return { name: data?.name, rawFlow: chunkDestination ? rawFlow.map((m) => ({ ...m, destination: chunkDestination })) : rawFlow };
  }

  let flow, generatedName;
  try {
    if (hasApprovedPlan && approvedItinerary.plan.length > MISSION_CHUNK_THRESHOLD) {
      const groups = groupPlanForMissionChunks(approvedItinerary.plan);
      const chunkResults = await Promise.all(groups.map((steps, i) => generateMissionChunk(steps, i === 0, i === groups.length - 1)));
      // Sanitize once over the merged raw flow, not per chunk - sanitizeFlow derives each
      // mission's id from a timestamp plus its index within the array it's given, and chunks
      // resolving in the same millisecond could otherwise hand out colliding ids.
      flow = sanitizeFlow(chunkResults.flatMap((r) => r.rawFlow));
      generatedName = chunkResults[0]?.name;
    } else {
      let data = await generateMissionsGrounded(SYSTEM_PROMPT, userPrompt, "mission flow");
      if (!data) {
        const completion = await client.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userPrompt },
            { role: "system", content: "Final language check: identify the language of the Description, not the destination. Write the experience name and every mission title, instruction and reward entirely in that language. A trip to Rome described in English must be written in English, never Italian or Spanish. Keep proper place names unchanged." },
          ],
          response_format: { type: "json_object" },
          temperature: 0.6,
          max_tokens: 16000,
        });
        data = JSON.parse(completion.choices[0].message.content);
      }
      flow = Array.isArray(data?.flow) ? sanitizeFlow(data.flow) : [];
      generatedName = data?.name;
    }
  } catch (err) {
    console.error("Mission generation failed (Gemini and OpenAI both unavailable)", err);
    throw new HttpsError("unavailable", aiUnavailableMessage(err));
  }

  // A chunk (or the whole call, on a short trip) can come back as valid JSON that simply falls
  // short of covering every approved day - the model quietly wrote fewer missions than asked,
  // which doesn't throw, so it would otherwise silently drop a day's content (exactly what
  // happened to the trailing days of a chunk that ran out of room). Every day-opener mission is
  // titled with its day number (see SYSTEM_PROMPT), so cross-check the approved plan's day
  // numbers against what actually made it into the flow, and synthesize a plain fallback mission
  // straight from the approved plan's own text for any day that's missing - guaranteeing every
  // approved day has at least something, the same way generateDayChunk pads a short plan chunk.
  if (hasApprovedPlan) {
    const covered = new Set(flow.map(dayNumberOf).filter((n) => n != null));
    const missingSteps = approvedItinerary.plan.filter((p) => Number.isFinite(Number(p.step)) && !covered.has(Number(p.step)));
    if (missingSteps.length) {
      console.error(`generateExperience missing day-opener missions for approved steps ${missingSteps.map((p) => p.step).join(",")} - synthesizing fallback missions from the approved plan text`);
      const fallbackMissions = sanitizeFlow(missingSteps.map((p) => ({ type: "story", title: p.title, text: p.summary, destination: p.destination })));
      fallbackMissions.forEach((fallback, idx) => {
        const day = Number(missingSteps[idx].step);
        const insertAt = flow.findIndex((m) => { const d = dayNumberOf(m); return d != null && d > day; });
        if (insertAt === -1) flow.push(fallback); else flow.splice(insertAt, 0, fallback);
      });
    }
    // The chunked path already tags every mission it writes with its real destination (see
    // generateMissionChunk), but a short trip's single, unchunked call was never asked for that
    // field - it only ever had the route map's fragile text-matching fallback. Since we already
    // know exactly which destination each approved day belongs to, backfill it onto every
    // mission whose day-opener title matches an approved step, closing the same gap here too
    // instead of leaving multi-destination trips short of the chunking threshold exposed to it.
    if (approvedItinerary.plan.some((p) => p.destination)) {
      const destinationByDay = new Map(approvedItinerary.plan.filter((p) => p.destination).map((p) => [Number(p.step), p.destination]));
      flow = flow.map((m) => {
        if (m.destination) return m;
        const day = dayNumberOf(m);
        const destination = day != null ? destinationByDay.get(day) : null;
        return destination ? { ...m, destination } : m;
      });
    }
  }

  if (!Array.isArray(flow) || flow.length === 0) {
    throw new HttpsError("internal", "The AI returned an unexpected experience shape.");
  }

  const [hotelMissions, attractionsMission] = await Promise.all([hotelMissionsPromise, attractionsMissionPromise]);
  const carMission = !sample && hasApprovedPlan && approvedItinerary.selectedCar
    ? carRental.carMission(approvedItinerary.selectedCar, carRental.normalizeCarRequest(approvedItinerary.carRequest, { startDate, endDate, place: location }), lang) : null;
  const extras = [...hotelMissions, carMission, attractionsMission].filter(Boolean);
  // A full experience gets its family puzzle pieces spread over the trip (functions/puzzlePlan.js).
  // Every mission in a destination carries the hotel chosen there (functions/stays.js), so the
  // participant sees and can navigate to the right hotel as the trip moves between destinations.
  const chosenStays = hasApprovedPlan ? (Array.isArray(approvedItinerary.selectedHotels) ? approvedItinerary.selectedHotels : [{ destination: location, hotel: approvedItinerary.selectedHotel }]) : [];
  const routeFlow = sample ? plans.sampleFlow(flow) : stays.attachStays(assignPuzzlePieces(insertExtrasIntoFlow(flow, extras)), chosenStays);

  return {
    ...(sample ? { sample: true } : {}),
    name: String(generatedName || prompt).slice(0, 120),
    flow: routeFlow,
  };
}
exports.generateExperience = onCall({ secrets: [openaiApiKey, geminiApiKey], ...CALLABLE, timeoutSeconds: 400 }, (request) => generateExperienceHandler(request));

// Turns a paid free sample into the whole experience (functions/plans.js). The AI plans the full
// trip from what the organizer described when creating the sample (aiRequest), picks the first
// suggested hotel per destination (the other suggestions stay as options the group can vote on)
// and writes every mission - then the organizer continues straight to publishing. The sample's
// own missions are replaced by the full journey.
exports.completeExperience = onCall({ secrets: [openaiApiKey, geminiApiKey], ...CALLABLE, timeoutSeconds: 900, memory: "512MiB" }, async (request) => {
  if (!isAccount(request.auth)) throw new HttpsError("unauthenticated", ACCOUNT_NEEDED);
  const id = request.data?.experienceId;
  if (typeof id !== "string" || !id || id.includes("/")) throw new HttpsError("invalid-argument", "An experience is required.");
  const ref = db.collection("experiences").doc(id);
  const exp = (await ref.get()).data();
  if (!exp) throw new HttpsError("not-found", "Experience not found.");
  if (!canManageExperience(request.auth, exp)) throw new HttpsError("permission-denied", "Only the organizer can complete this experience.");
  if (!plans.isLockedSample(exp)) return { alreadyComplete: true };
  if (PAYMENTS_ENABLED && !exp.paid && !isMasterToken(request.auth.token)) {
    throw new HttpsError("failed-precondition", "Payment is required to unlock the full experience.");
  }
  const req = exp.aiRequest;
  if (!req || !String(req.prompt || "").trim()) throw new HttpsError("failed-precondition", "This sample has no description to build from.");
  // One build at a time: a second tap (or a second device) waits for the first instead of paying
  // for the AI twice.
  await db.runTransaction(async tx => {
    const cur = (await tx.get(ref)).data() || {};
    if (cur.completing && Date.now() - cur.completing < 15 * 60 * 1000) throw new HttpsError("aborted", "The full experience is already being built. Please wait a moment.");
    tx.update(ref, { completing: Date.now() });
  });
  try {
    // The families/headcount as they are now (the organizer may have edited them in Studio).
    const data = { ...req, lang: exp.lang || req.lang, families: Array.isArray(exp.families) && exp.families.length ? exp.families : (req.families || []) };
    const plan = await proposeItineraryHandler({ auth: request.auth, data }, { full: true, skipQuota: true });
    const pick = (options) => (Array.isArray(options) && options.length ? { ...options[0], candidates: options } : null);
    const approvedItinerary = {
      name: plan.name,
      plan: plan.plan,
      selectedAttractions: plan.attractions || [],
      ...(Array.isArray(plan.hotelsByDestination)
        ? { selectedHotels: plan.hotelsByDestination.map(d => ({ destination: d.destination, hotel: pick(d.options) })) }
        : { selectedHotel: pick(plan.hotels) }),
      ...(plan.carRequest && plan.cars?.length ? { selectedCar: plan.cars[0], carRequest: plan.carRequest } : {}),
    };
    const built = await generateExperienceHandler({ auth: request.auth, data: { ...data, approvedItinerary } }, { full: true, skipQuota: true });
    await ref.update({
      flow: built.flow,
      unlocked: true,
      unlockedAt: admin.firestore.FieldValue.serverTimestamp(),
      completing: admin.firestore.FieldValue.delete(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return { missions: built.flow.length };
  } catch (e) {
    await ref.update({ completing: admin.firestore.FieldValue.delete() }).catch(() => {});
    throw e;
  }
});

const LANG_NAMES = {
  en: "English", he: "Hebrew", de: "German", pl: "Polish", el: "Greek",
  hu: "Hungarian", ja: "Japanese", it: "Italian", th: "Thai",
};

exports.translateExperience = onCall({ secrets: [openaiApiKey], ...CALLABLE, timeoutSeconds: 60 }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in before translating an experience.");
  }

  const { experienceId, targetLang } = request.data || {};
  if (!experienceId || typeof experienceId !== "string") {
    throw new HttpsError("invalid-argument", "An experience is required.");
  }
  if (!LANG_NAMES[targetLang]) {
    throw new HttpsError("invalid-argument", "Unsupported target language.");
  }

  const expRef = db.collection("experiences").doc(experienceId);
  const expSnap = await expRef.get();
  if (!expSnap.exists) {
    throw new HttpsError("not-found", "Experience not found.");
  }
  const exp = expSnap.data();
  // Only people who belong to this trip (organizer, master, a participant who joined, or anyone
  // when the organizer shared its memory book) may read its content - the trip id alone is not
  // a key. Being signed in proves nothing: anyone can sign in anonymously from the console.
  const member = canManageExperience(request.auth, exp)
    || (await expRef.collection("participantSessions").doc(request.auth.uid).get()).exists
    || (await expRef.collection("participants").doc(request.auth.uid).get()).exists
    || (exp.memoryPublic === true && !(Array.isArray(exp.families) && exp.families.length));
  if (!member) {
    throw new HttpsError("permission-denied", "Join this experience to see it.");
  }

  // The organizer's own language never needs translating - and for experiences created
  // before this field existed, exp.lang is undefined, so this just falls through to
  // (harmlessly) translating once and caching, rather than guessing.
  if (exp.lang === targetLang) {
    return { name: exp.name || "", story: exp.story || "", flow: exp.flow || [] };
  }

  const flow = Array.isArray(exp.flow) ? exp.flow : [];
  if (!flow.length && !exp.name && !exp.story) {
    return { name: exp.name || "", story: exp.story || "", flow };
  }

  const cacheRef = expRef.collection("translations").doc(targetLang);
  const cacheSnap = await cacheRef.get();
  const sourceUpdatedMs = exp.updatedAt?.toMillis ? exp.updatedAt.toMillis() : 0;
  if (cacheSnap.exists) {
    const cached = cacheSnap.data();
    // A cached translation is only good while it's at least as new as the source content -
    // any organizer edit since bumps updatedAt and invalidates it, so it gets rebuilt below.
    if (cached.sourceUpdatedAt?.toMillis && cached.sourceUpdatedAt.toMillis() >= sourceUpdatedMs) {
      return { name: cached.name || "", story: cached.story || "", flow: cached.flow || [] };
    }
  }

  await consumeAiQuota(admin, request.auth, "translate", targetLang);
  const client = new OpenAI({ apiKey: openaiApiKey.value().trim() });
  const sourceForPrompt = {
    name: exp.name || "",
    story: exp.story || "",
    flow: flow.map((m) => ({
      id: m.id, type: m.type, title: m.title || "", summary: m.summary || "", text: m.text || "", reward: m.reward || "",
      ...(m.type === "puzzle" && m.answer ? { answer: m.answer } : {}),
      ...(m.type === "quiz" && Array.isArray(m.options) && m.options.length
        ? { options: m.options, answer: m.answer || "" }
        : {}),
      ...(m.hotel ? { hotel: m.hotel } : {}),
      ...(m.type === "branch" && Array.isArray(m.options) && m.options.length
        ? { options: m.options.map((o) => ({ id: o.id, label: o.label || "" })) }
        : {}),
    })),
  };

  const systemPrompt = `You translate content for an interactive experience app called Morivo into ${LANG_NAMES[targetLang]}, for a participant who doesn't speak the language it was originally written in. Translate naturally and idiomatically, not word-for-word - it should read like it was written natively in ${LANG_NAMES[targetLang]}. Translate every "name", "story", "title", "summary", "text" and "reward" field. Keep summary a short sentence without URLs or booking information. A "hotel" field is a proper-noun hotel name - keep it exactly as-is, never translate or transliterate it. If a mission has an "answer" field (a puzzle's solution), translate it consistently with the translated "text" (the riddle) so the puzzle stays solvable: the translated answer must be exactly what a ${LANG_NAMES[targetLang]} speaker would naturally type as the answer to the translated riddle. If a "quiz" mission has an "options" array (a plain array of answer-choice strings) alongside its "answer", translate every option naturally, and the translated "answer" must be copied character-for-character from one of the translated "options" (the one that was correct in the original). If a mission has an "options" array of {id,label} objects (a branching choice), translate each option's "label" the same natural way; keep each option's "id" completely unchanged. Keep "id" and "type" fields completely unchanged - copy them through as given. Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape: {"name":"...","story":"...","flow":[{"id":"...","type":"...","title":"...","summary":"short summary without links","text":"...","reward":"...","answer":"only if the input mission had one","hotel":"only if the input mission had one","options":"only if the input mission had one, same shape as given (array of strings for quiz, array of {id,label} for branch)"}]}`;

  let completion;
  try {
    completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(sourceForPrompt) },
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });
  } catch (err) {
    console.error("OpenAI translate request failed", err);
    throw new HttpsError("unavailable", "The translation service failed to respond. Please try again.");
  }

  let data;
  try {
    data = JSON.parse(completion.choices[0].message.content);
  } catch (err) {
    throw new HttpsError("internal", "The AI returned data in an unexpected format.");
  }

  // Merge back onto the original missions by id, rather than trusting the AI's flow shape
  // wholesale - this keeps every structural field (points, day, date, lat/lng, qrCode...)
  // exactly as the organizer set it, even if the model drops or reorders something.
  const translatedById = new Map((Array.isArray(data.flow) ? data.flow : []).map((m) => [m.id, m]));
  const mergedFlow = flow.map((m) => {
    const t = translatedById.get(m.id);
    return {
      ...m,
      title: t?.title ? String(t.title).slice(0, 120) : m.title,
      summary: t?.summary ? String(t.summary).slice(0,180) : "",
      text: t?.text !== undefined ? String(t.text).slice(0, 1500) : m.text,
      reward: t?.reward !== undefined ? String(t.reward).slice(0, 120) : m.reward,
      ...(m.type === "puzzle" && t?.answer ? { answer: String(t.answer).slice(0, 80) } : {}),
      ...(m.type === "quiz" && Array.isArray(m.options) && m.options.length
        ? (() => {
          const translated = Array.isArray(t?.options) ? t.options.map((o) => String(o || "").slice(0, 120)) : [];
          const options = translated.length === m.options.length ? translated : m.options;
          const rawAnswer = t?.answer ? String(t.answer).slice(0, 120) : "";
          const correctIndex = m.options.indexOf(normalizeMission(m).answer);
          return { options, answer: options.includes(rawAnswer) ? rawAnswer : (options[correctIndex] || "") };
        })()
        : {}),
      ...(m.hotel && t?.hotel ? { hotel: String(t.hotel).slice(0, 120) } : {}),
      ...(m.type === "branch" && Array.isArray(m.options) && m.options.length
        ? {
          options: (() => {
            const translatedOptsById = new Map((Array.isArray(t?.options) ? t.options : []).map((o) => [o.id, o]));
            return m.options.map((o) => ({
              ...o,
              label: translatedOptsById.get(o.id)?.label ? String(translatedOptsById.get(o.id).label).slice(0, 120) : o.label,
            }));
          })(),
        }
        : {}),
    };
  });

  const result = {
    name: data.name ? String(data.name).slice(0, 120) : (exp.name || ""),
    story: data.story !== undefined ? String(data.story).slice(0, 4000) : (exp.story || ""),
    flow: mergedFlow,
  };

  await cacheRef.set({
    ...result,
    sourceUpdatedAt: exp.updatedAt || admin.firestore.FieldValue.serverTimestamp(),
    translatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return result;
});

exports.generateMemoryStory = onCall({ secrets: [openaiApiKey, geminiApiKey], ...CALLABLE, timeoutSeconds: 120 }, async (request) => {
  if (!isAccount(request.auth)) throw new HttpsError("unauthenticated", ACCOUNT_NEEDED);

  const { experienceId, familyId } = request.data || {};
  if (!experienceId) {
    throw new HttpsError("invalid-argument", "experienceId is required.");
  }

  const expRef = db.collection("experiences").doc(experienceId);
  const expSnap = await expRef.get();
  if (!expSnap.exists) {
    throw new HttpsError("not-found", "Experience not found.");
  }
  const experience = expSnap.data();
  if (!canManageExperience(request.auth,experience)) {
    throw new HttpsError("permission-denied", "Only the experience owner can generate its story.");
  }
  if((experience.families?.length||familyId)&&!experience.families?.some(f=>f.id===familyId))throw new HttpsError("invalid-argument","Select a family.");
  const bookRef=familyId?expRef.collection("familyBooks").doc(familyId):expRef;
  await consumeAiQuota(admin, request.auth, "story", experience.lang);

  const [mediaSnap, answersSnap] = await Promise.all([
    (familyId?expRef.collection("media").where("familyId","==",familyId):expRef.collection("media")).get(),
    (familyId?expRef.collection("answers").where("familyId","==",familyId):expRef.collection("answers")).get(),
  ]);

  const flow = require("./familyJourney").familyFlow(experience,familyId);
  const chapters = flow.map((m) => {
    const photos = mediaSnap.docs.filter((d) => !d.data().deleted && d.data().missionId === m.id);
    const quotes = answersSnap.docs.filter((d) => d.data().missionId === m.id);
    return {
      title: m.title,
      type: m.type,
      photoCount: photos.length,
      photoBy: [...new Set(photos.map((d) => d.data().participantName).filter(Boolean))],
      quotes: quotes.map((d) => ({ text: d.data().text, by: d.data().participantName })),
    };
  }).filter((c) => c.photoCount > 0 || c.quotes.length > 0);

  if (!chapters.length) {
    throw new HttpsError("failed-precondition", "No memories have been collected yet - nothing to write about.");
  }

  const chaptersText = chapters.map((c, i) =>
    `${i + 1}. "${c.title}" (${c.type})` +
    (c.photoCount ? ` - ${c.photoCount} photo/video captured${c.photoBy.length ? ` by ${c.photoBy.join(", ")}` : ""}` : "") +
    (c.quotes.length ? `\n   Quotes: ${c.quotes.map((q) => `"${q.text}" — ${q.by || "a participant"}`).join(" | ")}` : "")
  ).join("\n");

  const client = new OpenAI({ apiKey: openaiApiKey.value().trim(), timeout:25000, maxRetries:0 });
  const prompt = `You write warm, specific retellings of real interactive experiences for an app called Morivo. Given the experience's name, its original intent, and what actually happened chapter by chapter (real photo/video counts, who captured them, and real quotes participants wrote), write a flowing 3 to 5 paragraph narrative retelling of the experience as it actually happened. Reference the real chapters, real quotes and real people by name where given - do not invent details the input doesn't support. Write in the same language as the text below (detect it automatically). Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape: {"story": "the narrative text"}

Experience name: ${experience.name || ""}
Family: ${experience.families?.find(f=>f.id===familyId)?.name||""}
Original intent: ${experience.story || ""}

What happened, chapter by chapter:
${chaptersText}`;

  let story;
  const generated=await askGeminiJSON(prompt,"family memory story",{maxModels:3,timeoutMs:18000,validate:data=>typeof data?.story==="string"&&!!data.story.trim()});
  story=typeof generated?.story==="string"?generated.story:null;
  if(!story?.trim()){
    try {
      const completion=await client.chat.completions.create({model:"gpt-4o-mini",messages:[{role:"user",content:prompt}],response_format:{type:"json_object"},temperature:0.85});
      const parsed=extractJson(completion.choices?.[0]?.message?.content||"");
      story=typeof parsed?.story==="string"?parsed.story:null;
    } catch(err){ console.error("Memory story providers unavailable",err?.status||err?.code||"unknown"); }
  }
  if(!story?.trim())throw new HttpsError("unavailable",experience.lang==="he"?"שירות כתיבת הסיפור אינו זמין כרגע. התמונות והזיכרונות נשמרו; נסו שוב מאוחר יותר.":"Story writing is temporarily unavailable. Your photos and memories are safe; please try later.");

  const finalStory = String(story).trim().slice(0, 4000);
  await bookRef.set({
    memoryStory: finalStory,
    memoryStoryGeneratedAt: admin.firestore.FieldValue.serverTimestamp(),
  }, {merge:true});

  return { story: finalStory };
});

const REVISE_SYSTEM_PROMPT = `You revise existing interactive "experiences" (mission journeys) for an app called Morivo, based on a specific instruction from the organizer - things like "make it funnier", "less competitive", "suitable for younger children", "add a mission about X", "shorten it". You are given the CURRENT mission list as JSON and an instruction. Apply the instruction thoughtfully across the missions where it's relevant - rewrite titles/text/rewards as needed, and only change the number or order of missions if the instruction actually implies that (like "add one more" or "cut it down"). Keep everything grounded and specific, never generic. Write in the same language the current missions are already written in (detect it automatically) unless the instruction explicitly asks to translate. A "puzzle" mission has an "answer" field (its solution) alongside "text" (its riddle) - if you keep a puzzle mission's riddle unchanged, keep its answer unchanged too; if you rewrite the riddle or add a new puzzle mission, write a matching new "answer" (single word or short phrase, lowercase, no punctuation). A "quiz" mission has an "options" array (3-4 short answer choices) alongside its "answer" (the exact text of the correct option, copied character-for-character from "options") - if you keep a quiz mission's question unchanged, keep its options and answer unchanged too; if you rewrite the question or add a new quiz mission, write matching new "options" and "answer". If a mission has a "destination", "day" or "isCoordination" field, copy it into your response for that mission unchanged (even when you rewrite its title/text) - only leave them out for a brand-new mission you're adding whose destination/day isn't clear from the instruction or nearby missions. A mission with "isCoordination": true is a logistics mission (choosing a hotel, voting on attractions) in its own section, not part of the day-by-day journey - never give it a "day" number or move it into a specific day's content unless the instruction explicitly asks to change its nature. Include a short summary for each mission, at most 180 characters, without URLs or booking details; keep the full instructions and links in text. Respond with STRICT JSON only, no markdown fencing, no commentary, matching exactly this shape: {"flow":[{"type":"photo","title":"short title","summary":"short action summary without links","text":"one to two sentence instruction","reward":"short reward label","points":100,"answer":"only for type puzzle or quiz","options":"only for type quiz","destination":"only when the current mission list has this field - copy it through unchanged","day":"only when the current mission list has this field - copy it through unchanged","isCoordination":"only when the current mission list has this field - copy it through unchanged"}]}

"type" must be one of: ${MISSION_TYPES.join(", ")}. "points" is an integer between 50 and 200. "answer" must only be present when "type" is "puzzle" or "quiz". "options" must only be present when "type" is "quiz".`;

exports.reviseExperience = onCall({ secrets: [openaiApiKey], ...CALLABLE, timeoutSeconds: 60 }, async (request) => {
  if (!isAccount(request.auth)) throw new HttpsError("unauthenticated", ACCOUNT_NEEDED);

  const { flow, instruction, prompt, location, lang } = request.data || {};
  if (!Array.isArray(flow) || flow.length === 0) {
    throw new HttpsError("invalid-argument", "An existing set of missions is required.");
  }
  if (!instruction || !String(instruction).trim()) {
    throw new HttpsError("invalid-argument", "Tell the AI what to change.");
  }
  await consumeAiQuota(admin, request.auth, "revise", lang);

  const client = new OpenAI({ apiKey: openaiApiKey.value().trim() });
  const currentFlow = flow.map((m) => ({ type: m.type, title: m.title, text: m.text, reward: m.reward, points: m.points, ...(m.type === "puzzle" && m.answer ? { answer: m.answer } : {}), ...(m.type === "quiz" && Array.isArray(m.options) && m.options.length ? { options: m.options, answer: m.answer || "" } : {}), ...(m.destination ? { destination: m.destination } : {}), ...(Number.isFinite(m.day) ? { day: m.day } : {}), ...(m.isCoordination ? { isCoordination: true } : {}) }));
  const userPrompt = [
    prompt && String(prompt).trim() ? `Original experience description (the organizer's own words when they first created this): ${String(prompt).trim().slice(0, 1200)}` : null,
    location ? `Destination/location: ${location}` : null,
    lang ? `The experience is written in: ${LANG_NAMES[lang] || lang}` : null,
    `Current missions:\n${JSON.stringify(currentFlow)}`,
    `Instruction: ${instruction}`,
    `Stay grounded in the original description and destination above - use their real names, places and details when the instruction calls for new or rewritten content, don't invent generic filler instead.`,
  ].filter(Boolean).join("\n\n");

  let completion;
  try {
    completion = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: REVISE_SYSTEM_PROMPT + '\nPersonal reflections, opinions, feelings and closing questions such as what did you learn MUST be type note with no answer or options. Never grade a personal reflection. Only factual questions and riddles may have one correct answer.' },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.8,
    });
  } catch (err) {
    console.error("OpenAI revise request failed", err);
    throw new HttpsError("unavailable", "The AI service failed to respond. Please try again.");
  }

  let data;
  try {
    data = JSON.parse(completion.choices[0].message.content);
  } catch (err) {
    throw new HttpsError("internal", "The AI returned data in an unexpected format.");
  }

  const revised = sanitizeFlow(data.flow);
  if (!revised.length) {
    throw new HttpsError("internal", "The AI returned an unexpected experience shape.");
  }

  // The prompt asks the model to echo each mission's destination field through unchanged, but
  // nothing here forces that - if the edit didn't add or remove missions (the common case: a
  // tone/wording tweak, not a restructure), backfill any destination/day/coordination flag the
  // model dropped from the original mission at that same position, rather than leaving the route
  // map to fall back to guessing from text and reintroducing a grouping bug already fixed once.
  const withDestinations = revised.length === flow.length
    ? revised.map((m, i) => ({
        ...m,
        ...(!m.destination && flow[i]?.destination ? { destination: flow[i].destination } : {}),
        ...(!Number.isFinite(m.day) && Number.isFinite(flow[i]?.day) ? { day: flow[i].day } : {}),
        ...(!m.isCoordination && flow[i]?.isCoordination ? { isCoordination: true } : {}),
      }))
    : revised;

  return { flow: withDestinations };
});

exports.notifyOnOrganizerMessage = onDocumentCreated(
  { document: "experiences/{experienceId}/messages/{messageId}", secrets: [openaiApiKey] },
  async (event) => {
    const { experienceId } = event.params;
    const message = event.data?.data();
    if (!message?.text) return;

    // Family/school product - organizer messages reach every participant, so moderate before
    // it ever gets pushed out or stays visible in the feed.
    try {
      const client = new OpenAI({ apiKey: openaiApiKey.value().trim() });
      const moderation = await client.moderations.create({ model: "omni-moderation-latest", input: message.text });
      if (moderation.results?.[0]?.flagged) {
        console.warn("Organizer message flagged by moderation, deleting", experienceId, event.params.messageId);
        await event.data.ref.delete();
        return;
      }
    } catch (err) {
      console.error("Moderation check failed, proceeding without blocking", err);
    }

    const [participantsSnap, expSnap] = await Promise.all([
      db.collection("experiences").doc(experienceId).collection("participants").get(),
      db.collection("experiences").doc(experienceId).get(),
    ]);

    const tokens = [...new Set(participantsSnap.docs.map((d) => d.data().pushToken).filter(Boolean))];
    if (!tokens.length) return;

    const expName = expSnap.data()?.name || "Morivo";

    try {
      const response = await admin.messaging().sendEachForMulticast({
        tokens,
        notification: { title: expName, body: message.text.slice(0, 180) },
        ...PUSH_DELIVERY,
      });
      console.log(`Push sent: ${response.successCount}/${tokens.length} succeeded`);
    } catch (err) {
      console.error("Failed to send push notifications", err);
    }
  }
);

exports.moderateMediaUpload = onDocumentCreated(
  { document: "experiences/{experienceId}/media/{mediaId}", secrets: [openaiApiKey] },
  async (event) => {
    const media = event.data?.data();
    // Video isn't supported by the moderation model (image + text only) - flag it as a known
    // gap rather than silently skip it forever.
    if (!media?.downloadURL || !media.contentType?.startsWith("image/")) return;

    try {
      const client = new OpenAI({ apiKey: openaiApiKey.value().trim() });
      const moderation = await client.moderations.create({
        model: "omni-moderation-latest",
        input: [{ type: "image_url", image_url: { url: media.downloadURL } }],
      });
      if (moderation.results?.[0]?.flagged) {
        console.warn("Uploaded photo flagged by moderation, deleting", event.params.experienceId, event.params.mediaId);
        await event.data.ref.delete();
        if (media.storagePath) {
          try {
            await admin.storage().bucket().file(media.storagePath).delete();
          } catch (err) {
            console.error("Failed to delete flagged storage file", err);
          }
        }
      }
    } catch (err) {
      console.error("Photo moderation check failed, proceeding without blocking", err);
    }
  }
);

exports.moderateParticipantAnswer = onDocumentCreated(
  { document: "experiences/{experienceId}/answers/{answerId}", secrets: [openaiApiKey] },
  async (event) => {
    const answer = event.data?.data();
    if (!answer?.text) return;

    // Family/school product - a participant's written memory ends up in the shared Memory
    // Book and the organizer's live feed, so it needs the same moderation gate as organizer
    // broadcasts before it settles into either.
    try {
      const client = new OpenAI({ apiKey: openaiApiKey.value().trim() });
      const moderation = await client.moderations.create({ model: "omni-moderation-latest", input: answer.text });
      if (moderation.results?.[0]?.flagged) {
        console.warn("Participant answer flagged by moderation, deleting", event.params.experienceId, event.params.answerId);
        await event.data.ref.delete();
      }
    } catch (err) {
      console.error("Moderation check failed, proceeding without blocking", err);
    }
  }
);

// Brand/marketing art (hero panels, loading-screen backdrops). The base prompt for each key
// is always one of the fixed, server-defined templates below, never client-supplied text - a
// signed-in caller can only ever steer the mood/motifs within that template via a short,
// truncated "context" snippet (what they typed about their own experience), never replace it
// outright, so this can't be used to generate arbitrary AI-image content on our bill.
const BRAND_IMAGE_SPECS = {
  aiCreatorHero: {
    prompt: "A dreamy, abstract 3D illustration for a premium travel-and-events app's hero panel. Softly glowing golden and purple light forms drifting in a dark navy space, with real depth, soft bokeh and cinematic lighting, evoking the feeling of a journey coming to life. Faint glowing silhouettes of a camera, a map pin, a jigsaw puzzle piece, a trophy and an open book gently floating in the scene, connected by soft trails of light. No text, no logos, no readable words, no real people. Elegant, premium, three-dimensional, a genuine wow first impression.",
    size: "1024x1024",
  },
  bookBuildingHero: {
    prompt: "A bombastic, cinematic 3D illustration of a magical storybook assembling itself in mid-air: glowing pages turning and swirling into place, warm golden light particles, soft purple and teal magical energy swirling around the book, dramatic dark elegant background with real depth and volumetric light. No text, no readable words, no real people. Premium mobile-app loading-screen art style.",
    size: "1024x1024",
  },
  landingHero: {
    prompt: "A warm, cinematic lifestyle photo of a family of five - two parents and three children of different ages - walking together away from the camera along a tropical beach at golden-hour sunset, holding hands, silhouetted against a warm gold and orange sky with palm trees to one side. Wide establishing shot, editorial travel-photography style, faces not clearly visible, generic stock-photo feel rather than a specific identifiable place or real people. Warm, emotional, premium travel-app marketing photography.",
    size: "1536x1024",
  },
};

exports.generateBrandImage = onCall({ secrets: [openaiApiKey], ...CALLABLE, timeoutSeconds: 120 }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Sign in before generating brand art.");
  }

  const { key, context } = request.data || {};
  const spec = BRAND_IMAGE_SPECS[key];
  if (!spec) {
    throw new HttpsError("invalid-argument", "Unknown image key.");
  }

  // A per-experience personalization snippet - what the organizer typed about their own
  // experience (type, location, description). Bounded in length and only ever appended to our
  // own fixed template, never used as the prompt by itself.
  const cleanContext = typeof context === "string" ? context.trim().replace(/\s+/g, " ").slice(0, 500) : "";
  const prompt = cleanContext
    ? `${spec.prompt}\n\nPersonalize the mood, colors and any suggested motifs to fit this specific real experience (do not render any text, words or logos in the image): "${cleanContext}"`
    : spec.prompt;

  // The shared, un-personalized images are the site's own artwork, seen by everyone - only the
  // admin may replace them. Anyone may still make a personalized one for their own draft.
  if (!cleanContext && !isMasterToken(request.auth.token)) {
    throw new HttpsError("permission-denied", "Only the admin can change the site's artwork.");
  }
  await consumeAiQuota(admin, request.auth, "image");
  const client = new OpenAI({ apiKey: openaiApiKey.value().trim() });
  let result;
  try {
    result = await client.images.generate({ model: "gpt-image-1", prompt, size: spec.size, n: 1 });
  } catch (err) {
    console.error("OpenAI image generation failed", err);
    throw new HttpsError("unavailable", "Image generation failed. Please try again.");
  }

  const b64 = result?.data?.[0]?.b64_json;
  if (!b64) {
    throw new HttpsError("internal", "The AI didn't return an image.");
  }

  const buffer = Buffer.from(b64, "base64");
  const bucket = admin.storage().bucket();
  // A personalized image is one-off for this caller's draft, not the shared site default -
  // give it its own path so it never overwrites (or gets overwritten by) the shared asset
  // other users' un-personalized screens read from.
  const path = cleanContext ? `brand/${key}-${request.auth.uid}-${Date.now()}.png` : `brand/${key}.png`;
  const file = bucket.file(path);
  await file.save(buffer, { contentType: "image/png", metadata: { cacheControl: "public, max-age=3600" } });
  await file.makePublic();
  const url = `https://storage.googleapis.com/${bucket.name}/${path}?v=${Date.now()}`;

  if (!cleanContext) {
    await db.collection("siteAssets").doc(key).set({
      url,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  return { url };
});
