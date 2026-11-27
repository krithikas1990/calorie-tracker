// Point this at your deployed backend (see README). During local testing
// this defaults to your local dev server.
export const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";

// A short, readable reason from a failed backend call.
async function failure(response, what) {
  let reason = "";
  try {
    const body = await response.json();
    reason = body.error || "";
  } catch (e) {}
  if (response.status === 429) reason = "Too many requests. Wait a few minutes and try again.";
  return new Error(`${what}${reason ? `: ${reason}` : ` (${response.status})`}`.slice(0, 160));
}

// Calls YOUR backend (not Anthropic directly) so the API key never lives on the phone.
// `photos` is a list of base64 JPEGs of the same meal (1 to 3 angles).
// `description` (optional) is what the person typed or said about the meal.
// `alreadyCounted` (optional): [{ name, grams }] logged from a pack label or
// the family pot, so the photo only adds what else is on the plate.
// `checks` (optional): food preferences to flag items against (lib/prefs.js).
export async function analyzeMealImage(photos, knownFoods = [], description = "", alreadyCounted = [], checks = null) {
  const list = Array.isArray(photos) ? photos : [photos];
  const response = await fetch(`${BACKEND_URL}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      images: list.map((data) => ({ data, mediaType: "image/jpeg" })),
      knownFoods,
      description: description || undefined,
      alreadyCounted: alreadyCounted.length ? alreadyCounted : undefined,
      checks: checks || undefined,
    }),
  });
  if (!response.ok) throw await failure(response, "Couldn't read the photo");
  const parsed = await response.json();
  if (!Array.isArray(parsed.items)) throw new Error("Malformed response from server");
  return parsed;
}

// Typed or spoken description of a meal -> the same items list as a photo.
export async function describeMeal(text, knownFoods = [], checks = null) {
  const response = await fetch(`${BACKEND_URL}/api/describe`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, knownFoods, checks: checks || undefined }),
  });
  if (!response.ok) throw await failure(response, "Couldn't read that meal");
  const parsed = await response.json();
  if (!Array.isArray(parsed.items)) throw new Error("Malformed response from server");
  return parsed;
}

// Returns { reply, answer }: reply is the structured card (headline, stats,
// points, tip, follow_ups); answer is the same as plain text.
export async function askCoach(question, context) {
  const response = await fetch(`${BACKEND_URL}/api/insights`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, context }),
  });
  if (!response.ok) throw await failure(response, "The coach couldn't answer");
  const parsed = await response.json();
  if (!parsed.answer && !parsed.reply) throw new Error("Malformed response from server");
  return { reply: parsed.reply || null, answer: parsed.answer || "" };
}

export async function fetchNutrition(name) {
  const response = await fetch(`${BACKEND_URL}/api/nutrition`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (!response.ok) throw new Error(`Nutrition lookup failed (${response.status})`);
  const parsed = await response.json();
  if (!parsed.per_100g) throw new Error("Malformed response from server");
  return parsed.per_100g;
}

async function postJson(path, body, what) {
  const response = await fetch(`${BACKEND_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw await failure(response, what);
  return await response.json();
}

// Packaged food by barcode -> { found, product }.
export function lookupBarcode(code) {
  return postJson("/api/barcode", { code }, "Couldn't look up that barcode");
}

// Photo(s) of a pack's nutrition label -> { found, product, note }.
export function readLabel(photos, code) {
  return postJson("/api/label", { images: photos.map((data) => ({ data, mediaType: "image/jpeg" })), code }, "Couldn't read the label");
}

// What was cooked for the family -> { dishes: [{ name, total_katoris, grams_per_katori, per_katori }], note }.
export function estimateCooked({ photos = [], text = "", knownFoods = [], checks = null }) {
  return postJson("/api/cooked", { images: photos.map((data) => ({ data, mediaType: "image/jpeg" })), text, knownFoods, checks: checks || undefined }, "Couldn't estimate what was cooked");
}
