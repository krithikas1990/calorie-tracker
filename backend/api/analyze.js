import { allowRequest } from "../lib/rateLimit.js";
import { setCors, callClaudeForMeal, knownFoodsText, prefsText, ITEMS_JSON_SHAPE } from "../lib/claude.js";

// This runs on Vercel's servers, NOT on the phone. This is what keeps your
// API key private -- the app never sees it, it only talks to this endpoint.

const MAX_PHOTOS = 3;

const SYSTEM_PROMPT = `You are a nutrition estimation engine. You will be shown one or more photos of a meal. When there are several photos, they show the SAME plate from different angles: use all of them together to judge what is there and how much (a side view shows the depth of a bowl or katori), and never count a dish twice because it appears in more than one photo. The exact weight of the food is NOT provided, so you must visually estimate portion size using scale references in the images (plate diameter, utensils, hands, packaging, typical serving vessels).

For every distinct food item visible:
1. Identify it specifically (e.g. "grilled chicken breast", not just "meat").
2. Estimate its weight in grams from the visual portion size.
3. Using standard nutrition data per 100g for that food, calculate calories, protein (g), carbs (g), fat (g), and fiber (g) scaled to the estimated grams.

${ITEMS_JSON_SHAPE}
If you cannot identify any food, record an empty items list and say why in the note.`;

export default async function handler(req, res) {
  // Allow the Android app (and your browser during testing) to call this.
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!allowRequest(req, res, "analyze", 30)) return;

  const { image, mediaType, images, knownFoods, description, alreadyCounted, checks } = req.body || {};
  // New app versions send `images` (up to 3 angles); older ones send one `image`.
  const photos = Array.isArray(images) && images.length > 0
    ? images.filter((p) => p && typeof p.data === "string").slice(0, MAX_PHOTOS)
    : image ? [{ data: image, mediaType }] : [];
  if (photos.length === 0) return res.status(400).json({ error: "No image provided" });

  const intro = photos.length > 1
    ? `These ${photos.length} photos show the same meal from different angles. Analyze the meal and return the JSON as instructed.`
    : "Analyze this meal and return the JSON as instructed.";

  // Typed or spoken meals can come with photos: the words say what the dishes
  // and amounts are, the photos help judge portions.
  const said = typeof description === "string" && description.trim()
    ? `\n\nThe person also described this meal in their own words: "${description.trim().slice(0, 600)}". Use the description to identify the dishes and any quantities they state, and the photos to judge portions of everything else. Include items they mention even if they are not visible.`
    : "";

  // Items already logged from a pack label or the family pot: the photo is
  // only for whatever else is on the plate.
  const counted = (Array.isArray(alreadyCounted) ? alreadyCounted : [])
    .filter((c) => c && typeof c.name === "string")
    .slice(0, 10)
    .map((c) => `${c.name.slice(0, 80)} (${Math.round(Number(c.grams) || 0)} g)`);
  const countedText = counted.length
    ? `\n\nThese items are ALREADY counted separately, with exact amounts: ${counted.join("; ")}. Do NOT include them in your list, even if you see them in the photo. List only the OTHER foods on the plate. If there is nothing else, record an empty items list.`
    : "";

  try {
    const result = await callClaudeForMeal({
      checks,
      system: SYSTEM_PROMPT,
      content: [
        ...photos.map((p) => ({ type: "image", source: { type: "base64", media_type: p.mediaType || "image/jpeg", data: p.data } })),
        { type: "text", text: intro + said + countedText + knownFoodsText(knownFoods) + prefsText(checks) },
      ],
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "Server error", detail: err.detail });
  }
}
