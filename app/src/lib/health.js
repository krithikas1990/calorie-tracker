import { storageGet, storageSet } from "../storage.js";
import { dateKey } from "./meals.js";

// Daily health check-ins: water, sleep, weight, mood, symptoms, temperature
// and fasting. One record per day, saved only on the phone, like meals.

export const MOODS = ["Very low", "Low", "Okay", "Good", "Great"];
export const SLEEP_QUALITY = ["Poor", "Okay", "Good", "Great"];
export const SYMPTOMS = ["Bloating", "Constipation", "Acidity", "Cold", "Headache", "Joint pain", "Low energy"];
export const SEVERITY = ["Mild", "Moderate", "Strong"];
export const WHEN = ["Morning", "After lunch", "Evening", "Night"];
export const FASTS = ["Ekadashi", "Navratri", "16:8 eating window", "Water only"];

export const emptyDay = () => ({
  water: 0, // glasses
  sleep: null, // { minutes, quality }
  weight: null, // kg
  mood: null, // index into MOODS
  symptoms: [], // { name, severity, when: ["Morning", "Night", ...] }
  temperature: null, // { value, unit }
  notes: [], // { text, at } — as many as you like through the day
  fasts: [], // finished fasts that ended today: { type, startedAt, endedAt }
  checkedInAt: null,
});

async function readJson(key, fallback) {
  try {
    const d = await storageGet(key);
    return d && d.value ? JSON.parse(d.value) : fallback;
  } catch (e) {
    return fallback;
  }
}

// Older records kept one note string and one time of day per symptom.
function normalizeDay(rec) {
  const out = { ...emptyDay(), ...rec };
  if (typeof out.note === "string" && out.note.trim() && !(rec.notes && rec.notes.length)) out.notes = [{ text: out.note.trim(), at: out.checkedInAt || null }];
  delete out.note;
  out.symptoms = (out.symptoms || []).map((s) => ({ ...s, when: Array.isArray(s.when) ? s.when : s.when ? [s.when] : [] }));
  return out;
}

export const loadHealthDay = async (day) => normalizeDay(await readJson(`health:${day}`, {}));

// "morning & night", in the order of the day.
export const whenText = (when) => {
  const list = WHEN.filter((w) => (when || []).includes(w));
  return list.length ? list.join(" & ").toLowerCase() : "time not set";
};
export const saveHealthDay = (day, rec) => storageSet(`health:${day}`, JSON.stringify(rec));

// The last `n` days (oldest first), for the week view and the coach.
export async function loadHealthDays(n = 7, end = new Date()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    const day = dateKey(d);
    out.push({ day, date: d, ...(await loadHealthDay(day)) });
  }
  return out;
}

export async function loadHealthSettings() {
  return { glassMl: 250, waterGoal: 8, tempUnit: "F", activeFast: null, ...(await readJson("health-settings", {})) };
}
export const saveHealthSettings = (s) => storageSet("health-settings", JSON.stringify(s));

// Most recent weight before `day` (for "Last: 62.7 kg, Mon" and the week change).
export async function lastWeightBefore(day, lookback = 60) {
  const start = new Date(`${day}T00:00:00`);
  for (let i = 1; i <= lookback; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() - i);
    const rec = await readJson(`health:${dateKey(d)}`, null);
    if (rec && rec.weight) return { kg: rec.weight, day: dateKey(d), date: d };
  }
  return null;
}

export function minutesText(min) {
  if (min == null) return "–";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m ? `${h} h ${m} m` : `${h} h`;
}

export const cToF = (c) => Math.round((c * 9) / 5 * 10 + 320) / 10;
export const fToC = (f) => Math.round(((f - 32) * 5) / 9 * 10) / 10;

// Fever threshold: 100.4 °F / 38 °C.
export function isFever(t) {
  if (!t || !t.value) return false;
  return t.unit === "C" ? t.value >= 38 : t.value >= 100.4;
}

export function fastElapsedMin(fast, now = Date.now()) {
  return fast ? Math.max(0, Math.round((now - fast.startedAt) / 60000)) : 0;
}

// A short line for the coach: what was logged today.
export function healthForCoach(rec, settings) {
  if (!rec) return null;
  const out = {};
  if (rec.water) out.water = `${rec.water} of ${settings.waterGoal} glasses`;
  if (rec.sleep) out.sleep = `${minutesText(rec.sleep.minutes)}, ${SLEEP_QUALITY[rec.sleep.quality] || "quality not given"}`;
  if (rec.weight) out.weightKg = rec.weight;
  if (rec.mood != null) out.mood = MOODS[rec.mood];
  if (rec.symptoms.length) out.symptoms = rec.symptoms.map((s) => `${s.name} (${s.severity.toLowerCase()}, ${whenText(s.when)})`);
  if (rec.temperature) out.temperature = `${rec.temperature.value} °${rec.temperature.unit}`;
  if (rec.notes && rec.notes.length) out.notes = rec.notes.slice(-10).map((n) => (n.at ? `${new Date(n.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}: ` : "") + n.text.slice(0, 200));
  if (settings.activeFast) out.fastingNow = `${settings.activeFast.type}, ${minutesText(fastElapsedMin(settings.activeFast))} so far`;
  return Object.keys(out).length ? out : null;
}
