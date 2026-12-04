import { Capacitor, registerPlugin } from "@capacitor/core";
import { Health } from "capacitor-health";
import { workoutName, appName } from "./workouts.js";

// Health Connect is Android's shared store for fitness data. Strava (GPS
// runs, walks, rides), Samsung Health, Google Fit and most watches write
// their workouts there, so reading it brings all of them in at once.

const PERMISSIONS = ["READ_WORKOUTS", "READ_ACTIVE_CALORIES", "READ_DISTANCE"];

export async function healthConnectStatus() {
  if (!Capacitor.isNativePlatform()) return { available: false, reason: "Health Connect works in the phone app." };
  try {
    const r = await Health.isHealthAvailable();
    return r && r.available ? { available: true } : { available: false, reason: "Health Connect isn't set up on this phone." };
  } catch (e) {
    return { available: false, reason: e.message || "Health Connect isn't available." };
  }
}

// Shows Android's permission screen. Returns true if workouts can be read.
export async function connectHealthConnect() {
  const r = await Health.requestHealthPermissions({ permissions: PERMISSIONS });
  const granted = r && r.permissions ? r.permissions : [];
  // The plugin reports [{ READ_WORKOUTS: true }, ...] or similar; accept either shape.
  const ok = Array.isArray(granted)
    ? granted.some((p) => p === "READ_WORKOUTS" || (p && p.READ_WORKOUTS === true))
    : Boolean(granted && granted.READ_WORKOUTS);
  return ok;
}

export const openHealthConnectSettings = () => Health.openHealthConnectSettings();
export const installHealthConnect = () => Health.showHealthConnectInPlayStore();

// Today's workouts from Health Connect, in the app's own shape.
export async function readTodaysWorkouts(dayStart = new Date()) {
  const start = new Date(dayStart);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  const r = await Health.queryWorkouts({
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    includeHeartRate: false,
    includeRoute: false,
    includeSteps: false,
  });
  return (r && Array.isArray(r.workouts) ? r.workouts : []).map((w) => {
    const startMs = Date.parse(w.startDate);
    const endMs = Date.parse(w.endDate);
    // duration is in seconds; fall back to the start and end times.
    const minutes = Number(w.duration) > 0 ? Math.round(w.duration / 60) : Math.round((endMs - startMs) / 60000) || 0;
    return {
      id: `hc-${w.id || `${w.startDate}-${w.workoutType}`}`,
      source: "healthconnect",
      app: appName(w.sourceName || w.sourceBundleId),
      name: workoutName(w.workoutType),
      minutes,
      kcal: Math.round(Number(w.calories) || 0),
      distanceKm: Number(w.distance) > 0 ? Math.round(w.distance / 100) / 10 : null,
      startedAt: Number.isFinite(startMs) ? startMs : null,
    };
  });
}

// ---- sleep ----
// The workouts add-on can't read sleep, so the app has its own small Android
// plugin for it (android/app/src/main/java/.../HealthSleepPlugin.kt).
const HealthSleep = registerPlugin("HealthSleep");

export async function sleepPermissionGranted() {
  if (!Capacitor.isNativePlatform()) return false;
  const r = await HealthSleep.checkSleepPermission();
  return Boolean(r && r.granted);
}

export async function connectSleep() {
  const r = await HealthSleep.requestSleepPermission();
  return Boolean(r && r.granted);
}

// Last night's sleep: sessions between 6 pm yesterday and 2 pm today.
// Returns { minutes, start, end, app } or null when nothing was recorded.
export async function readLastNight(now = new Date()) {
  const from = new Date(now);
  from.setDate(from.getDate() - 1);
  from.setHours(18, 0, 0, 0);
  const to = new Date(now);
  to.setHours(14, 0, 0, 0);
  const r = await HealthSleep.readSleep({ startDate: from.toISOString(), endDate: to.toISOString() });
  const sessions = (r && Array.isArray(r.sessions) ? r.sessions : [])
    .map((s) => ({ ...s, startMs: Date.parse(s.startDate), endMs: Date.parse(s.endDate) }))
    .filter((s) => Number.isFinite(s.startMs) && s.endMs > s.startMs);
  if (!sessions.length) return null;
  const minutes = sessions.reduce((a, s) => a + Math.round((s.endMs - s.startMs) / 60000) - (Number(s.awakeMinutes) || 0), 0);
  return {
    minutes: Math.max(0, minutes),
    start: Math.min(...sessions.map((s) => s.startMs)),
    end: Math.max(...sessions.map((s) => s.endMs)),
    app: appName(sessions[0].source),
  };
}
