import { storageGet } from "../storage.js";
import { dateKey, sumMeal } from "./meals.js";
import { slotForHour, mealHour } from "./regulars.js";

// Most people don't log every meal. Instead of showing only what was logged
// (which says you ate 600 kcal on a day you skipped logging dinner), a meal
// that wasn't logged is filled in from your own history: the average of the
// same meal on days you did log it. Estimates are always marked with *.

export const MAIN_SLOTS = ["breakfast", "lunch", "dinner"];
const SLOT_ORDER = ["breakfast", "lunch", "snack", "dinner"];
const SLOT_SHARE = { breakfast: 0.25, lunch: 0.35, snack: 0.1, dinner: 0.3 }; // of a day's goal
const SLOT_DONE_HOUR = { breakfast: 11, lunch: 16, snack: 19, dinner: 22 }; // after this, a missing meal is estimated
export const SLOT_TIME = { breakfast: [8, 30], lunch: [13, 30], snack: [17, 0], dinner: [20, 30] }; // for meals added to a past day
const MIN_LOGS = 3; // logs of a meal before its own average is used
const LOOKBACK = 90;
const ZERO = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

const add = (a, b) => ({ calories: a.calories + b.calories, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat, fiber: a.fiber + b.fiber });
const scale = (a, f) => ({ calories: a.calories * f, protein: a.protein * f, carbs: a.carbs * f, fat: a.fat * f, fiber: a.fiber * f });

// A meal's slot: chosen by you (meal.slot), else from the time it was logged.
export function mealSlot(meal) {
  if (meal.slot) return meal.slot;
  const h = mealHour(meal);
  return h == null ? null : slotForHour(h);
}

export const slotLabel = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "Meal");
export const slotPlural = (s) => (s === "lunch" ? "lunches" : `${s}s`);

// Stored meals for the last `LOOKBACK` days (not `skipDay`, which is live in the app).
export async function loadHistory(historySummary, skipDay, now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - LOOKBACK);
  const cutoffKey = dateKey(cutoff);
  const days = Object.keys(historySummary || {}).filter((k) => k !== skipDay && k >= cutoffKey).sort();
  const out = [];
  for (const day of days) {
    try {
      const d = await storageGet(`day:${day}`);
      const meals = d && d.value ? JSON.parse(d.value) : [];
      out.push({ day, meals });
    } catch (e) {}
  }
  return out;
}

// What each meal of the day usually is, from the last 30 days you logged.
export function slotStats(history, now = new Date(), windowDays = 30) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - windowDays);
  const cutoffKey = dateKey(cutoff);
  const recent = history.filter((h) => h.day >= cutoffKey && h.day < dateKey(now));
  const stats = {};
  for (const s of SLOT_ORDER) stats[s] = { count: 0, total: { ...ZERO }, names: {} };
  for (const { meals } of recent) {
    const perSlot = {};
    for (const m of meals) {
      if (m.status !== "done" || !(m.items || []).length) continue;
      const s = mealSlot(m);
      if (!s) continue;
      perSlot[s] = add(perSlot[s] || ZERO, sumMeal(m.items));
      for (const it of m.items) {
        const n = String(it.name || "").trim();
        if (n) stats[s].names[n] = (stats[s].names[n] || 0) + 1;
      }
    }
    for (const [s, t] of Object.entries(perSlot)) {
      stats[s].count += 1;
      stats[s].total = add(stats[s].total, t);
    }
  }
  const trackedDays = recent.filter((h) => h.meals.some((m) => m.status === "done" || m.status === "skipped")).length;
  for (const s of SLOT_ORDER) {
    const st = stats[s];
    st.avg = st.count ? scale(st.total, 1 / st.count) : null;
    st.topNames = Object.entries(st.names).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => n.toLowerCase());
  }
  return { slots: stats, trackedDays, firstDay: recent.length ? recent[0].day : null };
}

function slotPassed(slot, dayKey, now) {
  const today = dateKey(now);
  if (dayKey < today) return true;
  if (dayKey > today) return false;
  return now.getHours() >= SLOT_DONE_HOUR[slot];
}

// The day's totals with missing meals filled in.
// Returns { logged, estimates: [{ slot, totals, basis, count, names }], total, skipped, isEstimated }.
export function estimateDay(meals, stats, goals, dayKey, now = new Date()) {
  const done = meals.filter((m) => m.status === "done");
  const logged = done.reduce((a, m) => add(a, sumMeal(m.items)), { ...ZERO });
  const haveSlots = new Set(done.map(mealSlot));
  const skipped = new Set(meals.filter((m) => m.status === "skipped").map((m) => m.slot));
  const estimates = [];
  const trackedDays = stats ? stats.trackedDays : 0;
  for (const slot of SLOT_ORDER) {
    if (haveSlots.has(slot) || skipped.has(slot) || !slotPassed(slot, dayKey, now)) continue;
    const st = stats && stats.slots[slot];
    if (slot === "snack") {
      // Only for people who usually have one.
      if (!st || st.count < MIN_LOGS || st.count < trackedDays * 0.5) continue;
    }
    if (st && st.count >= MIN_LOGS) {
      estimates.push({ slot, totals: st.avg, basis: "history", count: st.count, names: st.topNames });
    } else {
      const share = SLOT_SHARE[slot];
      estimates.push({ slot, totals: { calories: goals.calories * share, protein: goals.protein * share, carbs: goals.carbs * share, fat: goals.fat * share, fiber: goals.fiber * share }, basis: "typical", count: st ? st.count : 0, names: [] });
    }
  }
  const total = estimates.reduce((a, e) => add(a, e.totals), logged);
  return { logged, estimates, total, skipped: [...skipped], isEstimated: estimates.length > 0 };
}

// How much of the day's eating should be done by now (0-1), for scoring a day in progress.
export function dayFraction(meals, dayKey, now = new Date()) {
  const have = new Set(meals.filter((m) => m.status === "done" || m.status === "skipped").map((m) => (m.status === "skipped" ? m.slot : mealSlot(m))));
  let f = 0;
  for (const s of SLOT_ORDER) if (have.has(s) || slotPassed(s, dayKey, now)) f += SLOT_SHARE[s];
  return Math.min(1, f);
}

// Main meals not logged (and not marked skipped) over the last 30 days you used the app.
export function missedMeals(history, now = new Date(), windowDays = 30) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - windowDays);
  const cutoffKey = dateKey(cutoff);
  const today = dateKey(now);
  const used = history.filter((h) => h.day < today && h.meals.some((m) => m.status === "done" || m.status === "skipped")).map((h) => h.day);
  if (!used.length) return { total: 0, bySlot: {}, days: 0 };
  const start = used[0] > cutoffKey ? used[0] : cutoffKey;
  const byDay = new Map(history.map((h) => [h.day, h.meals]));
  const bySlot = { breakfast: 0, lunch: 0, dinner: 0 };
  let days = 0;
  for (let d = new Date(`${start}T00:00:00`); dateKey(d) < today; d.setDate(d.getDate() + 1)) {
    const meals = byDay.get(dateKey(d)) || [];
    days += 1;
    const have = new Set(meals.filter((m) => m.status === "done").map(mealSlot));
    const skipped = new Set(meals.filter((m) => m.status === "skipped").map((m) => m.slot));
    for (const s of MAIN_SLOTS) if (!have.has(s) && !skipped.has(s)) bySlot[s] += 1;
  }
  return { total: bySlot.breakfast + bySlot.lunch + bySlot.dinner, bySlot, days };
}

// A timestamp on `dayKey` at the usual time of `slot` (for meals added to a past day).
export function slotStamp(dayKey, slot) {
  const [h, m] = SLOT_TIME[slot] || [13, 0];
  const d = new Date(`${dayKey}T00:00:00`);
  d.setHours(h, m, 0, 0);
  return { loggedAt: d.getTime(), time: d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) };
}

// Average daily totals over the last n days that have meals logged.
export function averageDays(historySummary, n, today, now = new Date()) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - n);
  const cutoffKey = dateKey(cutoff);
  const days = Object.entries(historySummary || {}).filter(([k, v]) => k !== today && k >= cutoffKey && v && v.mealCount > 0);
  if (!days.length) return null;
  const sum = days.reduce((a, [, v]) => add(a, { calories: v.calories || 0, protein: v.protein || 0, carbs: v.carbs || 0, fat: v.fat || 0, fiber: v.fiber || 0 }), { ...ZERO });
  return { ...scale(sum, 1 / days.length), days: days.length };
}
