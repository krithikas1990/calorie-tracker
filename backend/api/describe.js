import { allowRequest } from "../lib/rateLimit.js";
import { setCors, callClaudeForMeal, knownFoodsText, prefsText, ITEMS_JSON_SHAPE } from "../lib/claude.js";

// Turns a typed or spoken description of a meal ("2 idlis with sambar and a
// cup of filter coffee") into the same items list a photo analysis returns.

const SYSTEM_PROMPT = `You are a nutrition estimation engine. You will be given a short description of what someone ate, typed or spoken (so it may have speech-to-text mistakes, Indian English, or regional dish names like rasam, kootu, poriyal, sambar).

For every distinct food item in the description:
1. Name it specifically and cleanly (fix obvious speech-to-text slips, e.g. "rasa" -> "rasam").
2. Work out its weight in grams from the quantity given. Indian household measures are common: 1 katori/bowl of dal or curry is about 150 g, 1 cup of rice about 150-180 g, 1 idli about 40 g, 1 dosa about 90 g, 1 chapati/phulka about 35-40 g, 1 cup of tea or coffee about 150 ml. If no quantity is given, assume one typical home serving.
3. Using standard nutrition data per 100g for that food as usually made at home, calculate calories, protein (g), carbs (g), fat (g), and fiber (g) scaled to those grams.

${ITEMS_JSON_SHAPE}
Set "confident" to false for an item whose quantity you had to assume or whose dish is ambiguous. If the text names no food, record an empty items list and say why in the note.`;

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!allowRequest(req, res, "describe", 60)) return;

  const { text, knownFoods, checks } = req.body || {};
  if (!text || typeof text !== "string" || !text.trim()) {
    return res.status(400).json({ error: "No description provided" });
  }

  try {
    const result = await callClaudeForMeal({
      checks,
      system: SYSTEM_PROMPT,
      content: `Meal description: ${text.trim().slice(0, 600)}${knownFoodsText(knownFoods)}${prefsText(checks)}`,
    });
    return res.status(200).json(result);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "Server error", detail: err.detail });
  }
}
