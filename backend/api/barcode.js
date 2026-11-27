import { allowRequest } from "../lib/rateLimit.js";
import { setCors, toNumber } from "../lib/claude.js";

// Looks up a packaged food by its barcode in Open Food Facts, a free, open
// product database (no key needed). Returns nutrition per 100 g and the pack
// size when the database has them.

function per100g(n) {
  const kcal = n["energy-kcal_100g"] != null ? toNumber(n["energy-kcal_100g"]) : toNumber(n.energy_100g) / 4.184;
  return {
    calories: Math.round(kcal),
    protein_g: toNumber(n.proteins_100g),
    carbs_g: toNumber(n.carbohydrates_100g),
    fat_g: toNumber(n.fat_100g),
    fiber_g: toNumber(n.fiber_100g),
  };
}

// Pack size in grams (ml counted as grams; close enough for food).
function packGrams(p) {
  const unit = String(p.product_quantity_unit || "").toLowerCase();
  const qty = toNumber(p.product_quantity);
  if (qty > 0 && (unit === "" || unit === "g" || unit === "ml")) return Math.round(qty);
  if (qty > 0 && (unit === "kg" || unit === "l")) return Math.round(qty * 1000);
  const m = String(p.quantity || "").match(/([\d.]+)\s*(kg|g|ml|l)\b/i);
  if (!m) return null;
  const v = parseFloat(m[1]);
  return Math.round(/^(kg|l)$/i.test(m[2]) ? v * 1000 : v);
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!allowRequest(req, res, "barcode", 120)) return;

  const code = String((req.body || {}).code || "").replace(/\D/g, "");
  if (code.length < 8 || code.length > 14) return res.status(400).json({ error: "That doesn't look like a barcode number" });

  try {
    const fields = "product_name,product_name_en,brands,quantity,product_quantity,product_quantity_unit,serving_quantity,nutriments,allergens_tags,traces_tags";
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${fields}`, {
      headers: { "User-Agent": "DailyValue/0.1 (personal calorie tracker)" },
    });
    if (r.status === 404) return res.status(200).json({ found: false });
    if (!r.ok) return res.status(502).json({ error: "The product database didn't answer. Try again or photograph the label." });
    const data = await r.json();
    const p = data && data.product;
    if (!p || data.status === 0) return res.status(200).json({ found: false });

    const nutrition = per100g(p.nutriments || {});
    const name = (p.product_name_en || p.product_name || "").trim();
    if (!name || nutrition.calories <= 0) return res.status(200).json({ found: false, partial: true });

    return res.status(200).json({
      found: true,
      product: {
        code,
        name,
        brand: String(p.brands || "").split(",")[0].trim(),
        pack_grams: packGrams(p),
        serving_grams: toNumber(p.serving_quantity) || null,
        per100g: nutrition,
        allergen_tags: [...(p.allergens_tags || []), ...(p.traces_tags || [])].filter((t) => typeof t === "string").slice(0, 20),
        source: "Open Food Facts",
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
}
