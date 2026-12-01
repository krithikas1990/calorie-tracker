import { storageGet, storageSet } from "../storage.js";

// Workouts: added by hand, or read from Health Connect (which also carries
// Strava, Samsung Health, Google Fit and watch workouts). Stored per day on
// the phone, like meals. Burned calories are shown next to what you ate;
// they don't change your calorie goal.

// MET values (energy cost vs sitting still) for easy / moderate / hard,
// from the Compendium of Physical Activities, rounded.
export const ACTIVITIES = [
  { id: "walk", label: "Walk", met: [3.0, 4.3, 5.0] },
  { id: "run", label: "Run", met: [7.0, 9.8, 11.5] },
  { id: "yoga", label: "Yoga", met: [2.5, 3.0, 4.0] },
  { id: "cycling", label: "Cycling", met: [4.0, 6.8, 10.0] },
  { id: "strength", label: "Gym / weights", met: [3.5, 5.0, 6.0] },
  { id: "swim", label: "Swim", met: [5.8, 7.0, 9.8] },
  { id: "badminton", label: "Badminton", met: [4.5, 5.5, 7.0] },
  { id: "dance", label: "Dance", met: [4.5, 5.5, 7.8] },
  { id: "chores", label: "Housework", met: [2.5, 3.5, 4.5] },
  { id: "other", label: "Other", met: [3.0, 5.0, 7.0] },
];

export const EFFORTS = ["Easy", "Moderate", "Hard"];

// kcal = MET x body weight (kg) x hours.
export function estimateKcal(activityId, effortIdx, minutes, weightKg) {
  const a = ACTIVITIES.find((x) => x.id === activityId) || ACTIVITIES[ACTIVITIES.length - 1];
  const met = a.met[Math.max(0, Math.min(2, effortIdx))];
  return Math.round(met * (Number(weightKg) || 0) * ((Number(minutes) || 0) / 60));
}

export async function loadWorkouts(day) {
  try {
    const d = await storageGet(`workouts:${day}`);
    return d && d.value ? JSON.parse(d.value) : [];
  } catch (e) {
    return [];
  }
}
export const saveWorkouts = (day, list) => storageSet(`workouts:${day}`, JSON.stringify(list));

export async function loadWorkoutSettings() {
  try {
    const d = await storageGet("workout-settings");
    return { weightKg: null, healthConnect: false, ignoredIds: [], lastSync: null, ...(d && d.value ? JSON.parse(d.value) : {}) };
  } catch (e) {
    return { weightKg: null, healthConnect: false, ignoredIds: [], lastSync: null };
  }
}
export const saveWorkoutSettings = (s) => storageSet("workout-settings", JSON.stringify({ ...s, ignoredIds: (s.ignoredIds || []).slice(-200) }));

export const burnedTotal = (list) => Math.round(list.reduce((a, w) => a + (Number(w.kcal) || 0), 0));

// "RUNNING" / "running_treadmill" / "biking" -> "Running", "Running treadmill", "Cycling".
export function workoutName(type) {
  const t = String(type || "").toLowerCase().replace(/^exercise_type_/, "").replace(/_/g, " ").trim();
  if (!t) return "Workout";
  if (t === "biking") return "Cycling";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// "com.strava" -> "Strava"; "com.sec.android.app.shealth" -> "Samsung Health".
export function appName(source) {
  const s = String(source || "").toLowerCase();
  if (s.includes("strava")) return "Strava";
  if (s.includes("shealth") || s.includes("samsung")) return "Samsung Health";
  if (s.includes("google.android.apps.fitness") || s.includes("google fit")) return "Google Fit";
  if (s.includes("fitbit")) return "Fitbit";
  if (s.includes("garmin")) return "Garmin";
  if (s.includes("runkeeper")) return "Runkeeper";
  return source ? String(source).split(".").pop().replace(/^\w/, (c) => c.toUpperCase()) : "Health Connect";
}
