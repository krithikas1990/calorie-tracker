import { sumMeal } from "./meals.js";
import { slotLabel } from "./estimate.js";

// A plain-words rating of the day's eating, for people who don't want to
// read grams. Out of 10, from four things: enough protein, enough fibre,
// not too much fat, and calories near the goal. A day in progress is
// judged against what should have been eaten by now, not the whole day.

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function dietScore(totals, goals, fraction) {
  if (!fraction || totals.calories < 50) return null;
  const want = (g) => Math.max(1, g * fraction);
  const pr = totals.protein / want(goals.protein);
  const fi = totals.fiber / want(goals.fiber);
  const fa = totals.fat / want(goals.fat);
  const ca = totals.calories / want(goals.calories);

  const parts = {
    protein: 2.5 * clamp(pr / 0.9),
    fiber: 2.5 * clamp(fi / 0.9),
    fat: fa <= 1.1 ? 2.5 : 2.5 * clamp(1 - (fa - 1.1) / 0.5),
    calories: Math.abs(ca - 1) <= 0.1 ? 2.5 : 2.5 * clamp(1 - (Math.abs(ca - 1) - 0.1) / 0.4),
  };

  const checks = [];
  if (pr >= 0.85) checks.push({ ok: true, key: "protein", text: "Protein close to your goal." });
  else checks.push({ ok: false, key: "protein", weight: 0.85 - pr, text: "Protein is low. Dal, curd, paneer, eggs or sprouts would help.", short: pr > 0.65 ? "a little low on protein" : "low on protein" });
  if (fi >= 0.85) checks.push({ ok: true, key: "fiber", text: "Good amount of fibre." });
  else checks.push({ ok: false, key: "fiber", weight: 0.85 - fi, text: "Fibre is low. A fruit, salad or sprouts would fix it.", short: fi > 0.65 ? "a little low on fibre" : "low on fibre" });
  if (fa <= 1.1) checks.push({ ok: true, key: "fat", text: "Not too much fat or fried food." });
  else checks.push({ ok: false, key: "fat", weight: fa - 1.1, text: "Quite a lot of fat or fried food today.", short: "a bit oily" });
  if (ca > 1.1) checks.push({ ok: false, key: "calories", weight: ca - 1.1, text: "More than your calories for the day so far.", short: "more than you need" });
  else if (ca < 0.6 && fraction >= 0.9) checks.push({ ok: false, key: "calories", weight: 0.6 - ca, text: "Much less food than you need today.", short: "eating too little" });
  else checks.push({ ok: true, key: "calories", text: "Calories on track." });

  const worst = checks.filter((c) => !c.ok).sort((a, b) => b.weight - a.weight)[0];
  // Anything to fix keeps the day below "Great".
  const score = Math.min(worst ? 8 : 10, Math.round(parts.protein + parts.fiber + parts.fat + parts.calories));
  const label = score >= 9 ? "Great" : score >= 7 ? "Good" : score >= 5 ? "Okay" : "Needs care";
  const reason = worst ? worst.short : "nicely balanced";
  return { score, label, reason, checks };
}

export const scoreColor = (s) => (s == null ? "#C9C4B4" : s >= 7 ? "#3F7D4E" : s >= 5 ? "#C9971F" : "#B23A48");

// Which foods gave most of each nutrient today, plus estimated meals.
const KEYS = { protein: "protein_g", carbs: "carbs_g", fat: "fat_g", fiber: "fiber_g" };
export function contributors(meals, estimates = []) {
  const out = {};
  for (const [k, field] of Object.entries(KEYS)) {
    const byName = new Map();
    for (const m of meals) {
      if (m.status !== "done") continue;
      for (const it of m.items || []) {
        const n = String(it.name || "").trim().toLowerCase();
        if (!n) continue;
        byName.set(n, (byName.get(n) || 0) + (it[field] || 0));
      }
    }
    const list = [...byName.entries()].filter(([, g]) => g >= 1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, g]) => ({ name, g: Math.round(g) }));
    for (const e of estimates) {
      const g = Math.round(e.totals[k] || 0);
      if (g >= 1) list.push({ name: `${slotLabel(e.slot).toLowerCase()}`, g, estimated: true });
    }
    out[k] = list;
  }
  return out;
}

export const mealsTotal = (meals) => meals.filter((m) => m.status === "done").reduce((a, m) => a + sumMeal(m.items).calories, 0);
