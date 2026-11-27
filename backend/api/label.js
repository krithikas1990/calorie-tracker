import { allowRequest } from "../lib/rateLimit.js";
import { setCors, callClaudeTool, toNumber } from "../lib/claude.js";

// Reads a packaged food's nutrition label (and front of pack) from photos,
// for packs without a barcode or ones the barcode database doesn't know.

const SYSTEM_PROMPT = `You read nutrition labels on packaged food, often Indian packs (FSSAI labels). You will get one or two photos: the nutrition table and maybe the front of the pack.

Find:
- the product name (and brand if visible)
- the net weight of the whole pack in grams (treat ml as grams)
- the serving size in grams if stated
- energy (kcal), protein, carbohydrate, fat and dietary fibre PER 100 g
- any allergens the pack declares ("Contains: peanuts, milk" or "May contain traces of tree nuts"), as plain words

If the label only gives values per serving, convert them to per 100 g using the serving size. If energy is only in kJ, divide by 4.184. If fibre is not listed, use 0. Copy numbers exactly as printed; do not estimate from the food's look.

Call the read_label tool once. Set found to false if no nutrition table is readable, and say why in the note.`;

const LABEL_TOOL = {
  name: "read_label",
  description: "Record what the nutrition label says.",
  input_schema: {
    type: "object",
    properties: {
      found: { type: "boolean" },
      name: { type: "string" },
      brand: { type: "string" },
      pack_grams: { type: "number", description: "Net weight of the whole pack in grams, or 0 if not visible" },
      serving_grams: { type: "number", description: "Serving size in grams, or 0 if not stated" },
      per_100g: {
        type: "object",
        properties: {
          calories: { type: "number" },
          protein_g: { type: "number" },
          carbs_g: { type: "number" },
          fat_g: { type: "number" },
          fiber_g: { type: "number" },
        },
        required: ["calories", "protein_g", "carbs_g", "fat_g", "fiber_g"],
      },
      allergens: { type: "array", items: { type: "string" }, description: "Allergens the pack declares, e.g. peanuts, milk, wheat, soy, tree nuts, sesame" },
      note: { type: "string" },
    },
    required: ["found", "name", "per_100g", "note"],
  },
};

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!allowRequest(req, res, "label", 30)) return;

  const { images, code } = req.body || {};
  const photos = (Array.isArray(images) ? images : []).filter((p) => p && typeof p.data === "string").slice(0, 2);
  if (photos.length === 0) return res.status(400).json({ error: "No photo provided" });

  try {
    const input = await callClaudeTool({
      system: SYSTEM_PROMPT,
      tool: LABEL_TOOL,
      maxTokens: 600,
      content: [
        ...photos.map((p) => ({ type: "image", source: { type: "base64", media_type: p.mediaType || "image/jpeg", data: p.data } })),
        { type: "text", text: "Read this pack's nutrition label." },
      ],
    });
    const per = input.per_100g || {};
    const per100g = {
      calories: Math.round(toNumber(per.calories)),
      protein_g: toNumber(per.protein_g),
      carbs_g: toNumber(per.carbs_g),
      fat_g: toNumber(per.fat_g),
      fiber_g: toNumber(per.fiber_g),
    };
    if (!input.found || per100g.calories <= 0) {
      return res.status(200).json({ found: false, note: String(input.note || "Couldn't read a nutrition table in that photo.") });
    }
    const digits = String(code || "").replace(/\D/g, "");
    return res.status(200).json({
      found: true,
      product: {
        code: digits.length >= 8 ? digits : null,
        name: String(input.name || "Packaged food").trim().slice(0, 80),
        brand: String(input.brand || "").trim().slice(0, 60),
        pack_grams: toNumber(input.pack_grams) || null,
        serving_grams: toNumber(input.serving_grams) || null,
        per100g,
        allergens: (Array.isArray(input.allergens) ? input.allergens : []).filter((a) => typeof a === "string").map((a) => a.trim().slice(0, 30)).slice(0, 12),
        source: "the label",
      },
    });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "Server error", detail: err.detail });
  }
}
