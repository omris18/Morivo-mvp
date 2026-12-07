// Image generation with Google Gemini - the second provider behind OpenAI for the experience
// background (experienceArtwork.js) and the birthday cartoon (celebrationCartoon.js), so one
// provider being down, out of credit or refusing a model doesn't stop the feature.
// Several image models are tried in order: a retired or overloaded model is skipped.
const GEMINI_IMAGE_MODELS = ["gemini-2.5-flash-image", "gemini-3-pro-image-preview", "gemini-2.5-flash-image-preview"];

// Sniffs the real type of an uploaded photo (the Storage path has no extension to trust).
function imageMime(buffer) {
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return "image/png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return "image/jpeg";
  if (buffer.slice(0, 4).toString() === "RIFF" && buffer.slice(8, 12).toString() === "WEBP") return "image/webp";
  if (buffer.slice(4, 12).toString().includes("ftypheic") || buffer.slice(4, 12).toString().includes("ftypmif1")) return "image/heic";
  return "image/jpeg";
}

// Returns {b64, mimeType} of the first image any model produces, or throws with every model's error.
async function geminiImage({ apiKey, prompt, aspectRatio, image, fetchImpl = fetch, models = GEMINI_IMAGE_MODELS, timeoutMs = 120000 }) {
  if (!apiKey) throw new Error("Gemini key missing");
  const parts = [{ text: prompt }];
  if (image) parts.push({ inlineData: { mimeType: imageMime(image), data: image.toString("base64") } });
  const errors = [];
  for (const model of models) {
    // Some models don't accept imageConfig; retry the same model once without it.
    for (const withRatio of aspectRatio ? [true, false] : [false]) {
      const generationConfig = { responseModalities: ["TEXT", "IMAGE"], ...(withRatio ? { imageConfig: { aspectRatio } } : {}) };
      try {
        const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({ contents: [{ parts }], generationConfig }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          const text = (await res.text()).slice(0, 300);
          errors.push(`${model}${aspectRatio && !withRatio ? " (no ratio)" : ""}: HTTP ${res.status} ${text}`);
          if (res.status === 400 && withRatio) continue; // try without imageConfig
          break; // 404 retired model, 429/5xx overloaded: next model
        }
        const json = await res.json();
        const found = (json?.candidates?.[0]?.content?.parts || []).find(p => p.inlineData?.data || p.inline_data?.data);
        const data = found?.inlineData || found?.inline_data;
        if (data?.data) return { b64: data.data, mimeType: data.mimeType || data.mime_type || "image/png", model };
        errors.push(`${model}: no image in the answer (${json?.candidates?.[0]?.finishReason || json?.promptFeedback?.blockReason || "empty"})`);
        break;
      } catch (e) {
        errors.push(`${model}: ${e.message}`);
        break;
      }
    }
  }
  throw new Error(`Gemini image generation failed: ${errors.join(" | ")}`);
}

module.exports = { geminiImage, imageMime, GEMINI_IMAGE_MODELS };
