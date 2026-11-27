import { storageGet } from "../storage.js";
import { dateKey, sumMeal } from "./meals.js";

// "Regulars" are meals you log again and again (your usual idli breakfast,
// your evening chai). They are worked out from your own history, so nothing
// extra is stored: edit a past meal and its regular updates too.

const LOOKBACK_DAYS = 60;
const MIN_TIMES = 2; // a meal becomes a regular once you've logged it twice

export const SLOTS = ["breakfast", "lunch", "snack", "dinner"];

export function slotForHour(h) {
  if (h >= 4 && h < 11) return "breakfast";
  if (h >= 11 && h < 16) return "lunch";
  if (h >= 16 && h < 19) return "snack";
  return "dinner";
}

// Older meals only stored a display time like "08:10 am"; newer ones also
// store loggedAt. Returns an hour 0-23, or null.
export function mealHour(meal) {
  if (meal.loggedAt) return new Date(meal.loggedAt).getHours();
  const m = String(meal.time || "").match(/(\d{1,2}):(\d{2})\s*([ap])?/i);
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (!m[3]) h = Number(m[1]);
  else if (m[3].toLowerCase() === "p") h += 12;
  return h;
}

function mealKey(items) {
  return items
    .map((it) => String(it.name || "").trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join("|");
}

// Reads the stored meals of recent past days (not today; today's meals are
// live in the app's state).
export async function loadPastMeals(historySummary, today) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - LOOKBACK_DAYS);
  const cutoffKey = dateKey(cutoff);
  const days = Object.keys(historySummary || {})
    .filter((k) => k !== today && k >= cutoffKey && historySummary[k] && historySummary[k].mealCount > 0)
    .sort();
  const out = [];
  for (const day of days) {
    try {
      const d = await storageGet(`day:${day}`);
      const meals = d && d.value ? JSON.parse(d.value) : [];
      for (const m of meals) {
        if (m.status === "done" && Array.isArray(m.items) && m.items.length > 0) {
          out.push({ day, time: m.time, loggedAt: m.loggedAt, items: m.items });
        }
      }
    } catch (e) {}
  }
  return out;
}

// meals: [{ day, time, loggedAt, items }] oldest first.
// Returns regulars ranked for the current time of day.
export function buildRegulars(meals, now = new Date()) {
  const groups = new Map();
  for (const m of meals) {
    const key = mealKey(m.items);
    if (!key) continue;
    const hour = mealHour(m);
    const slot = hour == null ? null : slotForHour(hour);
    const g = groups.get(key) || { key, count: 0, slots: {}, lastDay: "", items: m.items, todayCount: 0 };
    g.count += 1;
    if (slot) g.slots[slot] = (g.slots[slot] || 0) + 1;
    if (m.day >= g.lastDay) {
      g.lastDay = m.day;
      g.items = m.items; // latest version, including any portion edits
    }
    if (m.day === dateKey(now)) g.todayCount += 1;
    groups.set(key, g);
  }

  const currentSlot = slotForHour(now.getHours());
  const list = [];
  for (const g of groups.values()) {
    if (g.count < MIN_TIMES) continue;
    const topSlot = Object.entries(g.slots).sort((a, b) => b[1] - a[1])[0];
    const mainSlot = topSlot && topSlot[1] / g.count >= 0.6 ? topSlot[0] : null;
    const totals = sumMeal(g.items);
    list.push({
      key: g.key,
      title: g.items.map((it) => it.name).join(", "),
      items: g.items,
      calories: Math.round(totals.calories),
      count: g.count,
      todayCount: g.todayCount,
      mainSlot,
      score: g.count + 3 * (g.slots[currentSlot] || 0),
    });
  }
  return list.sort((a, b) => b.score - a.score || b.count - a.count);
}

// Short line under a regular, e.g. "Usual breakfast · 410 kcal".
export function regularSubtitle(r) {
  const when = r.todayCount > 0
    ? `${r.todayCount} today`
    : r.mainSlot
      ? `Usual ${r.mainSlot}`
      : `${r.count} times`;
  return `${when} · ${r.calories} kcal`;
}

// A fresh copy of the items for a new meal.
export function cloneItems(items) {
  return items.map((it) => ({
    ...it,
    perGram: { ...it.perGram },
    original_grams: it.estimated_grams,
    needs_confirm: false,
    flags: [],
    flagsOk: false,
  }));
}
