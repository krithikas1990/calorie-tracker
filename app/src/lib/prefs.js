import { storageGet, storageSet } from "../storage.js";

// Food preferences: how you eat. Saved only on the phone. They are sent
// (as a short summary) with each estimate and coach question so dish names,
// allergen warnings and suggestions fit you.

export const DIETS = [
  { id: "vegetarian", label: "Vegetarian" },
  { id: "eggetarian", label: "Eggetarian" },
  { id: "nonveg", label: "Non-veg" },
  { id: "vegan", label: "Vegan" },
  { id: "jain", label: "Jain" },
  { id: "flexible", label: "Flexible" },
];

export const ALLERGIES = ["Peanuts", "Tree nuts", "Milk", "Egg", "Wheat / gluten", "Soy", "Sesame", "Shellfish", "Fish"];
export const DOESNT_SUIT = ["Lactose", "Very spicy food", "Raw onion", "Rajma and chana"];
export const CUISINES = ["South Indian", "North Indian", "Bengali", "Gujarati", "Maharashtrian", "Continental"];
export const SPECIAL_DAYS = ["Ekadashi fast", "Navratri"];
export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const DEFAULT_PREFS = {
  set: false, // true once saved from the preferences screen
  dismissed: false, // the first-week nudge was closed
  diet: null,
  vegDays: [], // weekday numbers (0 = Sunday) with veg-only food
  specialDays: [],
  allergies: [],
  doesntSuit: [],
  avoid: [],
  cuisines: [],
};

export async function loadPrefs() {
  try {
    const d = await storageGet("food-prefs");
    return d && d.value ? { ...DEFAULT_PREFS, ...JSON.parse(d.value) } : { ...DEFAULT_PREFS };
  } catch (e) {
    return { ...DEFAULT_PREFS };
  }
}

export const savePrefs = (prefs) => storageSet("food-prefs", JSON.stringify(prefs));

// What the meal's food must not break today. A veg-only weekday makes a
// non-veg or flexible eater vegetarian for the day.
export function dietToday(prefs, date = new Date()) {
  const vegDay = (prefs.vegDays || []).includes(date.getDay());
  if (vegDay && (!prefs.diet || prefs.diet === "nonveg" || prefs.diet === "flexible" || prefs.diet === "eggetarian")) {
    return { diet: "vegetarian", vegDay: true };
  }
  return { diet: prefs.diet, vegDay: false };
}

const DIET_RULE = {
  vegetarian: "no meat, fish or egg",
  eggetarian: "no meat or fish (egg is fine)",
  vegan: "no meat, fish, egg, milk or other dairy, or honey",
  jain: "no meat, fish or egg, and no onion, garlic, potato or other root vegetables",
};

// The short summary sent to the backend with an estimate.
// `flagWords` are the exact words an item may be flagged with.
export function checksFor(prefs, date = new Date()) {
  if (!prefs || !prefs.set) return null;
  const { diet, vegDay } = dietToday(prefs, date);
  const dietWord = DIET_RULE[diet] ? `Not ${diet}` : null;
  return {
    allergies: prefs.allergies,
    avoid: prefs.avoid,
    diet: dietWord ? { word: dietWord, rule: DIET_RULE[diet], vegDay } : null,
    cuisines: prefs.cuisines,
  };
}

// Everything, for the coach.
export function prefsForCoach(prefs, date = new Date()) {
  if (!prefs || !prefs.set) return null;
  const dietLabel = (DIETS.find((d) => d.id === prefs.diet) || {}).label || "not set";
  return {
    diet: dietLabel,
    todayIsVegOnlyDay: dietToday(prefs, date).vegDay,
    vegOnlyDays: (prefs.vegDays || []).map((d) => WEEKDAYS[d]),
    specialDays: prefs.specialDays,
    allergies: prefs.allergies,
    doesntSuit: prefs.doesntSuit,
    doesNotEat: prefs.avoid,
    mostlyEats: prefs.cuisines,
  };
}

// "Vegetarian · veg-only Tue, Sat" and "Allergy: peanuts · no mushroom".
export function prefsSummary(prefs) {
  if (!prefs || !prefs.set) return null;
  const diet = (DIETS.find((d) => d.id === prefs.diet) || {}).label;
  const line1 = [diet, prefs.vegDays.length ? `veg-only ${prefs.vegDays.map((d) => WEEKDAYS[d]).join(", ")}` : null].filter(Boolean).join(" · ");
  const line2 = [
    prefs.allergies.length ? `Allergy: ${prefs.allergies.join(", ").toLowerCase()}` : null,
    prefs.avoid.length ? `no ${prefs.avoid.join(", ").toLowerCase()}` : null,
  ].filter(Boolean).join(" · ");
  return { line1: line1 || "No diet set", line2 };
}

// Open Food Facts allergen tags ("en:peanuts") -> our allergy names.
const OFF_ALLERGENS = {
  "en:peanuts": "Peanuts",
  "en:nuts": "Tree nuts",
  "en:milk": "Milk",
  "en:eggs": "Egg",
  "en:gluten": "Wheat / gluten",
  "en:soybeans": "Soy",
  "en:sesame-seeds": "Sesame",
  "en:crustaceans": "Shellfish",
  "en:molluscs": "Shellfish",
  "en:fish": "Fish",
};

// Flags for a packaged food: allergens the pack declares (from the barcode
// database or the label photo) that you're allergic to.
export function packFlags(product, prefs) {
  if (!prefs || !prefs.set || !prefs.allergies.length) return [];
  const declared = new Set();
  for (const t of product.allergen_tags || []) if (OFF_ALLERGENS[t]) declared.add(OFF_ALLERGENS[t]);
  for (const a of product.allergens || []) {
    const hit = ALLERGIES.find((x) => x.toLowerCase().split(" / ")[0] === String(a).toLowerCase() || String(a).toLowerCase().includes(x.toLowerCase().split(" / ")[0]));
    if (hit) declared.add(hit);
  }
  return prefs.allergies.filter((a) => declared.has(a));
}
