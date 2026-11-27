import { allowRequest } from "../lib/rateLimit.js";
import { setCors, callClaudeTool, toNumber, knownFoodsText, prefsText, flagWords } from "../lib/claude.js";

// "What was cooked": the whole pot of each dish made for the household,
// from photos of the pots and/or a description ("rice from 2 cups raw,
// rasam about 1.2 litres"). Returns each dish's total in katoris and the
// nutrition of one katori, so shares and leftovers can be worked out.

const SYSTEM_PROMPT = `You estimate what an Indian household cooked for one meal: the whole quantity in each pot, not one person's plate.

You may get photos of the pots or vessels on the stove, a description, or both. The description wins where they disagree: it may give raw quantities ("rice from 2 cups raw", "1 cup dry channa") or cooked ones ("about 1.2 litres of rasam").

Work in katoris (small bowls). One katori is about 150 g of cooked food (about 150 ml for liquids like rasam or sambar). Useful conversions: 1 cup raw rice (about 200 g) cooks to about 600 g, so 4 katoris; 1 cup dry dal or channa (about 200 g) cooks to about 3 to 4 katoris of dal or kootu depending on water; rotis and dosas are counted as pieces, so give them as katoris of about 40 g (one roti) and say so in the name, e.g. "Phulka (1 katori = 1 phulka)".

For each dish:
1. A specific name (use the household's own name if given).
2. total_katoris: how many katoris the whole pot holds.
3. grams_per_katori: usually 150; 40 for one roti or phulka; 90 for one dosa.
4. Nutrition for ONE katori as usually cooked at home, including typical oil or ghee.

Call the record_cooked tool once with every dish.`;

const COOKED_TOOL = {
  name: "record_cooked",
  description: "Record each dish cooked for the household with its total amount and per-katori nutrition.",
  input_schema: {
    type: "object",
    properties: {
      dishes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            total_katoris: { type: "number" },
            grams_per_katori: { type: "number" },
            per_katori: {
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
            confident: { type: "boolean" },
            flags: { type: "array", items: { type: "string" }, description: "Only if given a list to check: exact words from it that this dish may contain or break." },
          },
          required: ["name", "total_katoris", "grams_per_katori", "per_katori", "confident"],
        },
      },
      note: { type: "string" },
    },
    required: ["dishes", "note"],
  },
};

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!allowRequest(req, res, "cooked", 30)) return;

  const { images, text, knownFoods, checks } = req.body || {};
  const allowed = flagWords(checks);
  const photos = (Array.isArray(images) ? images : []).filter((p) => p && typeof p.data === "string").slice(0, 3);
  const description = typeof text === "string" ? text.trim().slice(0, 800) : "";
  if (photos.length === 0 && !description) return res.status(400).json({ error: "Add a photo of the pots or list the dishes" });

  const ask = [
    photos.length ? `These ${photos.length} photo(s) show the pots of what was cooked.` : "",
    description ? `What was cooked, in their words: "${description}"` : "",
  ].filter(Boolean).join(" ");

  try {
    const input = await callClaudeTool({
      system: SYSTEM_PROMPT,
      tool: COOKED_TOOL,
      maxTokens: 1200,
      content: [
        ...photos.map((p) => ({ type: "image", source: { type: "base64", media_type: p.mediaType || "image/jpeg", data: p.data } })),
        { type: "text", text: ask + knownFoodsText(knownFoods) + prefsText(checks) },
      ],
    });
    const dishes = (Array.isArray(input.dishes) ? input.dishes : [])
      .filter((d) => d && typeof d.name === "string" && d.name.trim() && toNumber(d.total_katoris) > 0)
      .slice(0, 10)
      .map((d) => {
        const per = d.per_katori || {};
        return {
          name: d.name.trim().slice(0, 80),
          total_katoris: Math.round(toNumber(d.total_katoris) * 2) / 2,
          grams_per_katori: toNumber(d.grams_per_katori) || 150,
          per_katori: {
            calories: toNumber(per.calories),
            protein_g: toNumber(per.protein_g),
            carbs_g: toNumber(per.carbs_g),
            fat_g: toNumber(per.fat_g),
            fiber_g: toNumber(per.fiber_g),
          },
          confident: d.confident !== false,
          flags: (Array.isArray(d.flags) ? d.flags : [])
            .map((f) => allowed.find((w) => w.toLowerCase() === String(f).trim().toLowerCase()))
            .filter((f, i, a) => f && a.indexOf(f) === i),
        };
      });
    return res.status(200).json({ dishes, note: String(input.note || "") });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "Server error", detail: err.detail });
  }
}
