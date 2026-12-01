import { Capacitor } from "@capacitor/core";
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
