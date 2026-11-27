import { storageGet, storageSet } from "../storage.js";
import { dateKey } from "./meals.js";
import { slotForHour } from "./regulars.js";

// The "kitchen": packs you've scanned (and how much is left in an open one),
// pots of food cooked for the family (and how much is left), and how many
// people usually eat. All of it stays on the phone.

const KEEP_POTS_DAYS = 4; // leftovers older than this are dropped

async function readJson(key, fallback) {
  try {
    const d = await storageGet(key);
    return d && d.value ? JSON.parse(d.value) : fallback;
  } catch (e) {
    return fallback;
  }
}

export async function loadKitchen() {
  const [products, pots, householdSize] = await Promise.all([
    readJson("products", []),
    readJson("pots", []),
    readJson("household-size", 4),
  ]);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - KEEP_POTS_DAYS);
  const freshPots = pots.filter((p) => p.cookedOn >= dateKey(cutoff) && p.remainingKatoris > 0);
  return { products, pots: freshPots, householdSize: Number(householdSize) || 4 };
}

export const saveProducts = (products) => storageSet("products", JSON.stringify(products.slice(0, 40)));
export const savePots = (pots) => storageSet("pots", JSON.stringify(pots));
export const saveHouseholdSize = (n) => storageSet("household-size", JSON.stringify(n));

// ---- packaged food ----

// A raw item (the shape the backend returns) for `grams` of a pack.
export function packItem(product, grams, flags = []) {
  const f = grams / 100;
  const n = product.per100g;
  return {
    name: product.brand ? `${product.name} (${product.brand})` : product.name,
    estimated_grams: Math.round(grams),
    calories: n.calories * f,
    protein_g: n.protein_g * f,
    carbs_g: n.carbs_g * f,
    fat_g: n.fat_g * f,
    fiber_g: n.fiber_g * f,
    confident: true,
    flags,
  };
}

// Remembers a product (newest first), with an open pack's remaining grams.
export function upsertProduct(products, product, openRemaining) {
  const key = product.code || product.name.toLowerCase();
  const others = products.filter((p) => (p.code || p.name.toLowerCase()) !== key);
  const entry = { ...product, openRemaining: openRemaining > 0 ? Math.round(openRemaining) : 0, lastUsed: Date.now() };
  return [entry, ...others];
}

// ---- family pots ----

export function katoriText(k) {
  const whole = Math.floor(k);
  const half = k - whole >= 0.5;
  const num = whole === 0 && half ? "½" : `${whole}${half ? "½" : ""}`;
  return `${num} katori${k >= 2 ? "s" : ""}`;
}

// A raw item for `katoris` of a dish (or a pot, which has the same fields).
export function dishItem(dish, katoris) {
  const p = dish.per_katori;
  return {
    name: dish.name,
    estimated_grams: Math.round(katoris * dish.grams_per_katori),
    calories: p.calories * katoris,
    protein_g: p.protein_g * katoris,
    carbs_g: p.carbs_g * katoris,
    fat_g: p.fat_g * katoris,
    fiber_g: p.fiber_g * katoris,
    confident: dish.confident !== false,
    flags: dish.flags || [],
  };
}

export const roundHalf = (n) => Math.max(0, Math.round(n * 2) / 2);

export function currentSlot(now = new Date()) {
  const s = slotForHour(now.getHours());
  return s === "snack" ? "lunch" : s;
}

// "From today's lunch", "From yesterday's dinner", "From Monday's dinner".
export function potOrigin(pot, today = dateKey()) {
  const slot = pot.slot || "meal";
  if (pot.cookedOn === today) return `From today's ${slot}`;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (pot.cookedOn === dateKey(y)) return `From yesterday's ${slot}`;
  const day = new Date(`${pot.cookedOn}T00:00:00`).toLocaleDateString([], { weekday: "long" });
  return `From ${day}'s ${slot}`;
}

// True for leftovers cooked two or more days ago: eat them first.
export function eatSoon(pot, today = dateKey()) {
  const d = new Date(`${today}T00:00:00`) - new Date(`${pot.cookedOn}T00:00:00`);
  return d >= 2 * 24 * 3600 * 1000;
}
