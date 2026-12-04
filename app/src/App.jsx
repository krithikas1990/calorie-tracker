import React, { useState, useRef, useMemo, useEffect } from "react";
import { Settings, TrendingUp, CalendarDays, Undo2, UtensilsCrossed } from "lucide-react";
import { storageGet, storageSet } from "./storage.js";
import { MACRO_COLORS, INK, PAPER, BG, MUTED, DEFAULT_GOALS } from "./theme.js";
import { uid, dateKey, fileToBase64, normalizeItems, recomputeItem, sumDay } from "./lib/meals.js";
import { savePhoto, deletePhoto, deleteDays, readPhotoBase64, mealPhotoPaths } from "./lib/photos.js";
import { loadPastMeals, buildRegulars, cloneItems } from "./lib/regulars.js";
import { loadPrefs, savePrefs, checksFor, prefsForCoach, prefsSummary, packFlags, dietToday, DEFAULT_PREFS } from "./lib/prefs.js";
import { loadKitchen, saveProducts, savePots, saveHouseholdSize, packItem, upsertProduct, dishItem } from "./lib/kitchen.js";
import { analyzeMealImage, describeMeal, fetchNutrition } from "./api.js";
import { capturePhoto, CameraSource } from "./lib/capture.js";
import { Rule, MacroBar } from "./components/ui.jsx";
import { MealCard } from "./components/MealCard.jsx";
import { GoalsModal } from "./components/GoalsModal.jsx";
import { CalendarView } from "./components/CalendarView.jsx";
import { TrendsView } from "./components/TrendsView.jsx";
import { CoachView } from "./components/CoachView.jsx";
import { RegularsStrip, RegularsListSheet } from "./components/Regulars.jsx";
import { LogSheet } from "./components/LogSheet.jsx";
import { LogDock } from "./components/LogDock.jsx";
import { DescribeSheet } from "./components/DescribeSheet.jsx";
import { PhotoViewer } from "./components/PhotoViewer.jsx";
import { BarcodeSheet } from "./components/BarcodeSheet.jsx";
import { FamilySheet } from "./components/FamilySheet.jsx";
import { LeftoversSheet } from "./components/LeftoversSheet.jsx";
import { FoodPrefsSheet, PrefsNudge } from "./components/FoodPrefsSheet.jsx";
import { WorkoutSheet } from "./components/WorkoutSheet.jsx";
import { ActivityCard } from "./components/ActivityCard.jsx";
import { HealthCard } from "./components/HealthCard.jsx";
import { CheckInSheet, SymptomsSheet, WaterSheet, FastSheet } from "./components/HealthSheets.jsx";
import { HealthWeekView } from "./components/HealthWeekView.jsx";
import { emptyDay, loadHealthDay, saveHealthDay, loadHealthSettings, saveHealthSettings, lastWeightBefore, healthForCoach } from "./lib/health.js";
import { loadWorkouts, saveWorkouts, loadWorkoutSettings, saveWorkoutSettings } from "./lib/workouts.js";
import { healthConnectStatus, connectHealthConnect, readTodaysWorkouts, installHealthConnect, connectSleep, readLastNight } from "./lib/healthconnect.js";

const MAX_ANGLES = 3;

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export default function App() {
  const [meals, setMeals] = useState([]);
  const [goals, setGoals] = useState(DEFAULT_GOALS);
  const [foodDictionary, setFoodDictionary] = useState([]);
  const [coachMessages, setCoachMessages] = useState(null);
  const [historySummary, setHistorySummary] = useState({});
  const [tab, setTab] = useState("today");
  const [showGoals, setShowGoals] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState(() => dateKey());
  const [showLogSheet, setShowLogSheet] = useState(false);
  const [showAllRegulars, setShowAllRegulars] = useState(false);
  const [describeMode, setDescribeMode] = useState(null); // "text" | "voice" | null
  const [pastMeals, setPastMeals] = useState([]);
  const [toast, setToast] = useState(null); // { text, undoId }
  const [viewingPhotosOf, setViewingPhotosOf] = useState(null); // meal id
  const [sheet, setSheet] = useState(null); // "barcode" | "family" | "leftovers" | null
  const [kitchen, setKitchen] = useState({ products: [], pots: [], householdSize: 4 });
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [showPrefs, setShowPrefs] = useState(false);
  const [nudgeLater, setNudgeLater] = useState(false);
  const [workouts, setWorkouts] = useState([]);
  const [workoutSettings, setWorkoutSettings] = useState({ weightKg: null, healthConnect: false, ignoredIds: [], lastSync: null });
  const [hcAvailable, setHcAvailable] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(null);
  const [showWorkoutSheet, setShowWorkoutSheet] = useState(false);
  const [health, setHealth] = useState(emptyDay);
  const [healthSettings, setHealthSettings] = useState({ glassMl: 250, waterGoal: 8, tempUnit: "F", activeFast: null });
  const [lastWeight, setLastWeight] = useState(null);
  const [healthSheet, setHealthSheet] = useState(null); // "checkin" | "symptoms" | "water" | "fast" | null
  const [trendsView, setTrendsView] = useState("food");
  const [healthRefresh, setHealthRefresh] = useState(0);
  const photoCache = useRef(new Map()); // meal id -> base64 photos sent so far
  const analysisRun = useRef(new Map()); // meal id -> latest request number

  // If the app stays open past midnight, switch to the new day instead of
  // saving yesterday's meals under the new date.
  useEffect(() => {
    const checkDate = async () => {
      const now = dateKey();
      if (now === today) return;
      setLoaded(false);
      let nextMeals = [];
      try {
        const d = await storageGet(`day:${now}`);
        if (d && d.value) nextMeals = JSON.parse(d.value);
      } catch (e) {}
      setToday(now);
      setMeals(nextMeals);
      setLoaded(true);
    };
    const onVisible = () => { if (document.visibilityState === "visible") checkDate(); };
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(checkDate, 60000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [today]);

  useEffect(() => {
    (async () => {
      try {
        const g = await storageGet("goals");
        if (g && g.value) setGoals(JSON.parse(g.value));
      } catch (e) {}
      try {
        const fd = await storageGet("food-dictionary");
        if (fd && fd.value) setFoodDictionary(JSON.parse(fd.value));
      } catch (e) {}
      try {
        const h = await storageGet("history-summary");
        if (h && h.value) setHistorySummary(JSON.parse(h.value));
      } catch (e) {}
      try {
        const d = await storageGet(`day:${today}`);
        if (d && d.value) setMeals(JSON.parse(d.value));
      } catch (e) {}
      setLoaded(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const totals = sumDay(meals);
    const doneCount = meals.filter((m) => m.status === "done").length;
    const nextSummary = { ...historySummary, [today]: { ...totals, mealCount: doneCount } };
    setHistorySummary(nextSummary);
    (async () => {
      try {
        await storageSet(`day:${today}`, JSON.stringify(meals));
        await storageSet("history-summary", JSON.stringify(nextSummary));
      } catch (e) {
        console.error("Storage save failed", e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meals, loaded]);

  // Past days' meals, for working out your regulars. Reloaded on a new day.
  useEffect(() => {
    if (!loaded) return;
    loadPastMeals(historySummary, today).then(setPastMeals).catch(() => {});
    loadKitchen().then(setKitchen).catch(() => {});
    loadPrefs().then(setPrefs).catch(() => {});
    Promise.all([loadWorkouts(today), loadWorkoutSettings()]).then(([list, ws]) => {
      setWorkouts(list);
      setWorkoutSettings(ws);
      if (ws.healthConnect) syncHealthConnect(ws);
    }).catch(() => {});
    healthConnectStatus().then((r) => setHcAvailable(r.available)).catch(() => setHcAvailable(false));
    Promise.all([loadHealthDay(today), loadHealthSettings()]).then(([rec, hs]) => {
      setHealth(rec);
      setHealthSettings(hs);
      if (hs.sleepSync) syncSleep(rec);
    }).catch(() => {});
    lastWeightBefore(today).then(setLastWeight).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today]);

  const regulars = useMemo(() => {
    const todays = meals
      .filter((m) => m.status === "done" && (m.items || []).length > 0)
      .slice()
      .reverse()
      .map((m) => ({ day: today, time: m.time, loggedAt: m.loggedAt, items: m.items }));
    return buildRegulars([...pastMeals, ...todays]);
  }, [pastMeals, meals, today]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const dayTotals = useMemo(() => sumDay(meals), [meals]);

  // Photo from the dock / Log a meal: a new meal.
  const takePhoto = async (source) => {
    setShowLogSheet(false);
    const file = await capturePhoto(source);
    if (file) await addPhotoToMeal(file, null);
  };

  // Works out a meal from whatever it has: its photos (up to 3 angles), what
  // was said for typed or spoken meals, and items already counted exactly
  // (`fixedRaw`: a pack's label values, family pots, leftovers), which stay
  // as they are while the photo adds anything else on the plate.
  // Only the newest request counts.
  const analyseMeal = async (id, photos, description, fixedRaw = []) => {
    const fixedItems = normalizeItems(fixedRaw);
    if (photos.length === 0 && !description) {
      setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, status: "done", items: fixedItems, error: null, note: undefined } : m)));
      return;
    }
    const run = (analysisRun.current.get(id) || 0) + 1;
    analysisRun.current.set(id, run);
    setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, status: "loading", error: null } : m)));
    try {
      const counted = fixedRaw.map((it) => ({ name: it.name, grams: it.estimated_grams }));
      const result = photos.length > 0
        ? await analyzeMealImage(photos, foodDictionary, description, counted, checksFor(prefs))
        : await describeMeal(description || "", foodDictionary, checksFor(prefs));
      if (analysisRun.current.get(id) !== run) return; // a newer photo superseded this
      const items = [...fixedItems, ...normalizeItems(result.items)];
      if (items.length === 0) throw new Error(result.note || "Couldn't find any food. Try another photo or name the dishes.");
      setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, status: "done", items, note: result.note } : m)));
    } catch (err) {
      if (analysisRun.current.get(id) !== run) return;
      setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, status: "error", error: err.message || "Analysis failed" } : m)));
    }
  };

  // Every photo of a meal as base64: from memory, or from the saved files
  // if the app was restarted since.
  const photosForMeal = async (meal) => {
    const cached = photoCache.current.get(meal.id);
    if (cached && cached.length >= mealPhotoPaths(meal).length) return cached;
    const out = [];
    for (const p of mealPhotoPaths(meal)) {
      try { out.push(await readPhotoBase64(p)); } catch (e) {}
    }
    return out;
  };

  // Saves a photo on the phone and records it on the meal (first photo or an extra angle).
  const storePhoto = async (id, base64, index, file) => {
    const isFirst = index === 0;
    if (isFirst && file) {
      const imageUrl = URL.createObjectURL(file);
      setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, imageUrl } : m)));
    }
    try {
      const path = await savePhoto(isFirst ? id : `${id}-${index + 1}`, base64);
      setMeals((prev) => prev.map((m) => {
        if (m.id !== id) return m;
        return isFirst ? { ...m, photoPath: path } : { ...m, extraPhotoPaths: [...(m.extraPhotoPaths || []), path] };
      }));
    } catch (e) {
      console.error("Photo save failed", e);
    }
  };

  // mealId null: a new photo meal. Otherwise another photo of that meal,
  // which can be a typed or spoken meal getting its first photo.
  const addPhotoToMeal = async (file, mealId) => {
    const existing = mealId ? meals.find((m) => m.id === mealId) : null;
    const id = existing ? existing.id : uid();
    if (!existing) {
      setMeals((prev) => [{ id, time: nowTime(), loggedAt: Date.now(), source: "photo", status: "loading", items: [] }, ...prev]);
    }

    let base64;
    try {
      base64 = await fileToBase64(file);
    } catch (err) {
      if (!existing) setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, status: "error", error: err.message || "Could not read photo" } : m)));
      return;
    }

    const earlier = existing ? await photosForMeal(existing) : [];
    if (earlier.length >= MAX_ANGLES) return;
    const photos = [...earlier, base64];
    photoCache.current.set(id, photos);
    setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, angleCount: photos.length } : m)));
    await storePhoto(id, base64, photos.length - 1, file);
    await analyseMeal(id, photos, existing ? existing.description : undefined, existing ? existing.fixedRaw : undefined);
  };

  // "+ ANGLE" / "+ PHOTO" on a meal card: Android asks camera or gallery.
  const handleAddAngle = async (mealId) => {
    const file = await capturePhoto(CameraSource.Prompt);
    if (file) await addPhotoToMeal(file, mealId);
  };

  // Typed or spoken meals, optionally with photos picked in the same sheet.
  const handleDescribe = async (text, files = []) => {
    const id = uid();
    const source = describeMode === "voice" ? "voice" : "text";
    setDescribeMode(null);
    setShowLogSheet(false);
    setMeals((prev) => [{ id, time: nowTime(), loggedAt: Date.now(), source, description: text, status: "loading", items: [] }, ...prev]);
    const photos = [];
    for (const file of files.slice(0, MAX_ANGLES)) {
      try {
        const base64 = await fileToBase64(file);
        photos.push(base64);
        await storePhoto(id, base64, photos.length - 1, file);
      } catch (e) {
        console.error("Could not read photo", e);
      }
    }
    if (photos.length > 0) {
      photoCache.current.set(id, photos);
      setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, angleCount: photos.length } : m)));
    }
    await analyseMeal(id, photos, text);
  };

  // Removes one photo and works the meal out again from what's left.
  // The only photo of a photo meal takes the meal with it.
  const handleRemovePhoto = async (mealId, idx) => {
    const meal = meals.find((m) => m.id === mealId);
    if (!meal) return;
    const paths = mealPhotoPaths(meal);
    if (paths.length <= 1 && !meal.description && !meal.fixedRaw) {
      setViewingPhotosOf(null);
      handleDelete(mealId);
      return;
    }
    const cached = photoCache.current.get(mealId);
    const photos = cached && cached.length === paths.length ? cached.slice() : await photosForMeal(meal);
    photos.splice(idx, 1);
    const rest = paths.filter((_, i) => i !== idx);
    if (paths[idx]) deletePhoto(paths[idx]);
    photoCache.current.set(mealId, photos);
    setMeals((prev) => prev.map((m) => (m.id === mealId
      ? { ...m, photoPath: rest[0], extraPhotoPaths: rest.slice(1), imageUrl: idx === 0 ? undefined : m.imageUrl, angleCount: rest.length }
      : m)));
    if (rest.length === 0) setViewingPhotosOf(null);
    await analyseMeal(mealId, photos, meal.description, meal.fixedRaw);
  };

  const handleRetry = async (meal) => {
    const photos = await photosForMeal(meal);
    if (photos.length === 0 && !meal.description && !meal.fixedRaw) return;
    analyseMeal(meal.id, photos, meal.description, meal.fixedRaw);
  };

  // A meal made of exactly-known items (pack, family pot, leftovers), with an
  // optional plate photo for whatever else was eaten with it.
  const addCountedMeal = async ({ source, fixedRaw, plateFile, toastText }) => {
    const id = uid();
    setSheet(null);
    setShowLogSheet(false);
    setMeals((prev) => [{ id, time: nowTime(), loggedAt: Date.now(), source, fixedRaw, status: plateFile ? "loading" : "done", items: normalizeItems(fixedRaw) }, ...prev]);
    if (!plateFile) {
      if (toastText) setToast({ text: toastText });
      return;
    }
    try {
      const base64 = await fileToBase64(plateFile);
      photoCache.current.set(id, [base64]);
      setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, angleCount: 1 } : m)));
      await storePhoto(id, base64, 0, plateFile);
      await analyseMeal(id, [base64], undefined, fixedRaw);
    } catch (e) {
      setMeals((prev) => prev.map((m) => (m.id === id ? { ...m, status: "done", items: normalizeItems(fixedRaw) } : m)));
    }
  };

  const updateKitchen = (patch) => {
    setKitchen((k) => {
      const next = { ...k, ...patch };
      if (patch.products) saveProducts(next.products).catch(() => {});
      if (patch.pots) savePots(next.pots).catch(() => {});
      if (patch.householdSize) saveHouseholdSize(next.householdSize).catch(() => {});
      return next;
    });
  };

  // Barcode: grams of a pack, optionally the rest kept as an open pack.
  const handleAddPack = ({ product, grams, keepOpen, plateFile }) => {
    updateKitchen({ products: upsertProduct(kitchen.products, product, keepOpen) });
    const item = packItem(product, grams, packFlags(product, prefs));
    addCountedMeal({ source: "packaged", fixedRaw: [item], plateFile, toastText: `Added ${grams} g ${product.name} · ${Math.round(item.calories)} kcal` });
  };

  // Family meal: your share becomes your meal, what's left becomes leftovers.
  const handleFamilySave = ({ slot, people, items, leftovers }) => {
    const pots = leftovers.map((l) => ({
      id: uid(),
      name: l.dish.name,
      cookedOn: today,
      slot,
      per_katori: l.dish.per_katori,
      grams_per_katori: l.dish.grams_per_katori,
      flags: l.dish.flags || [],
      remainingKatoris: l.katoris,
    }));
    updateKitchen({ householdSize: people, pots: [...pots, ...kitchen.pots] });
    const kcal = Math.round(items.reduce((a, it) => a + it.calories, 0));
    addCountedMeal({ source: "family", fixedRaw: items, toastText: `Saved your ${slot} · ${kcal} kcal${pots.length ? ` · ${pots.length} leftover${pots.length > 1 ? "s" : ""} saved` : ""}` });
  };

  const handleEatLeftovers = ({ picks, freshFile }) => {
    const byId = new Map(kitchen.pots.map((p) => [p.id, p]));
    const items = picks.map((pk) => dishItem(byId.get(pk.potId), pk.katoris));
    const pots = kitchen.pots
      .map((p) => {
        const pk = picks.find((x) => x.potId === p.id);
        return pk ? { ...p, remainingKatoris: Math.max(0, p.remainingKatoris - pk.katoris) } : p;
      })
      .filter((p) => p.remainingKatoris > 0);
    updateKitchen({ pots });
    const kcal = Math.round(items.reduce((a, it) => a + it.calories, 0));
    addCountedMeal({ source: "leftovers", fixedRaw: items, plateFile: freshFile, toastText: `Logged leftovers · ${kcal} kcal` });
  };

  const handleDiscardPot = (potId) => updateKitchen({ pots: kitchen.pots.filter((p) => p.id !== potId) });

  // Answer to "May contain peanuts": no clears the warning; yes keeps a small
  // tag on the item so it's visible later.
  const handleFlagAnswer = (mealId, itemIdx, yes) => {
    setMeals((prev) => prev.map((m) => {
      if (m.id !== mealId) return m;
      const items = m.items.map((it, i) => (i === itemIdx ? { ...it, flagsOk: true, flags: yes ? it.flags : [] } : it));
      return { ...m, items };
    }));
  };

  const handleSavePrefs = (next) => {
    setPrefs(next);
    setShowPrefs(false);
    savePrefs(next).catch(() => {});
    setToast({ text: "Food preferences saved" });
  };

  const handleDismissNudge = () => {
    const next = { ...prefs, dismissed: true };
    setPrefs(next);
    savePrefs(next).catch(() => {});
  };

  // ---- health check-ins ----
  const updateHealth = (patch) => {
    setHealth((prev) => {
      const next = { ...prev, ...patch };
      saveHealthDay(today, next).catch(() => {});
      return next;
    });
    setHealthRefresh((n) => n + 1);
  };
  // Water count plus the time of each glass added (shown in the Water sheet).
  const setWater = (n) => {
    const count = Math.max(0, n);
    let times = [...(health.waterTimes || [])];
    if (count > health.water) for (let k = health.water; k < count; k++) times.push(Date.now());
    else times = times.slice(0, Math.max(0, times.length - (health.water - count)));
    updateHealth({ water: count, waterTimes: times });
  };
  const updateHealthSettings = (patch) => {
    setHealthSettings((prev) => {
      const next = { ...prev, ...patch };
      saveHealthSettings(next).catch(() => {});
      return next;
    });
  };

  // Sleep from Health Connect (Samsung Health, Fitbit, Google Fit, a watch).
  // A sleep time you've edited by hand is kept; only synced ones are refreshed.
  async function syncSleep(rec = health) {
    if (rec.sleep && rec.sleep.source === "manual") return;
    try {
      const night = await readLastNight(new Date());
      if (!night) return;
      updateHealth({ sleep: { minutes: night.minutes, quality: rec.sleep ? rec.sleep.quality : null, source: night.app, start: night.start, end: night.end } });
    } catch (e) {
      console.log("Sleep sync failed", e);
    }
  }

  const handleConnectSleep = async () => {
    const status = await healthConnectStatus();
    if (!status.available) {
      if (window.confirm("Health Connect isn't set up on this phone. Open the Play Store to install it?")) installHealthConnect().catch(() => {});
      return false;
    }
    try {
      const ok = await connectSleep();
      if (!ok) {
        setToast({ text: "Sleep permission wasn't given. Try again and allow Sleep." });
        return false;
      }
      updateHealthSettings({ sleepSync: true });
      await syncSleep();
      return true;
    } catch (e) {
      setToast({ text: `Couldn't connect sleep: ${e.message || "unknown error"}` });
      return false;
    }
  };

  const handleCheckIn = (patch) => {
    updateHealth(patch);
    if (patch.weight) updateWorkoutSettings({ weightKg: patch.weight }); // keeps workout estimates current
    setHealthSheet(null);
    setToast({ text: "Check-in saved" });
  };
  const handleSymptoms = (patch) => {
    updateHealth(patch);
    setHealthSheet(null);
    setToast({ text: patch.symptoms.length || patch.temperature ? "Saved. Hope you feel better soon." : "Saved" });
  };
  const handleStartFast = (type) => updateHealthSettings({ activeFast: { type, startedAt: Date.now() } });
  const handleEndFast = () => {
    const f = healthSettings.activeFast;
    if (!f) return;
    updateHealth({ fasts: [...health.fasts, { ...f, endedAt: Date.now() }] });
    updateHealthSettings({ activeFast: null });
  };

  const weightChange = (() => {
    if (!health.weight || !lastWeight) return null;
    const d = Math.round((health.weight - lastWeight.kg) * 10) / 10;
    const since = lastWeight.date.toLocaleDateString([], { weekday: "short" });
    return d === 0 ? `same as ${since}` : `${d > 0 ? "+" : "−"}${Math.abs(d)} kg since ${since}`;
  })();

  // ---- workouts ----
  const updateWorkouts = (fn) => {
    setWorkouts((prev) => {
      const next = fn(prev);
      saveWorkouts(today, next).catch(() => {});
      return next;
    });
  };
  const updateWorkoutSettings = (patch) => {
    setWorkoutSettings((prev) => {
      const next = { ...prev, ...patch };
      saveWorkoutSettings(next).catch(() => {});
      return next;
    });
  };

  const handleAddWorkout = (w, weightKg) => {
    if (weightKg) updateWorkoutSettings({ weightKg });
    updateWorkouts((prev) => [...prev, { ...w, id: uid(), source: "manual", startedAt: Date.now() }]);
    setShowWorkoutSheet(false);
    setToast({ text: `Added ${w.name.toLowerCase()} · ${w.kcal} kcal burned` });
  };

  // A Health Connect workout you remove stays hidden on later syncs.
  const handleRemoveWorkout = (w) => {
    if (!window.confirm(`Remove ${w.name} (${w.kcal} kcal)?`)) return;
    updateWorkouts((prev) => prev.filter((x) => x.id !== w.id));
    if (w.source === "healthconnect") updateWorkoutSettings({ ignoredIds: [...(workoutSettings.ignoredIds || []), w.id] });
  };

  // Replaces today's Health Connect workouts with a fresh read; hand-added ones stay.
  async function syncHealthConnect(settings = workoutSettings) {
    setSyncing(true);
    setSyncError(null);
    try {
      const fresh = await readTodaysWorkouts(new Date());
      const ignored = new Set(settings.ignoredIds || []);
      updateWorkouts((prev) => {
        const manual = prev.filter((w) => w.source !== "healthconnect");
        const synced = fresh.filter((w) => !ignored.has(w.id) && w.minutes > 0);
        return [...manual, ...synced].sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
      });
      updateWorkoutSettings({ lastSync: Date.now() });
    } catch (e) {
      setSyncError(`Couldn't read Health Connect: ${e.message || "unknown error"}. Check its permissions for this app.`);
    } finally {
      setSyncing(false);
    }
  }

  const handleConnectHealthConnect = async () => {
    setSyncError(null);
    const status = await healthConnectStatus();
    if (!status.available) {
      if (window.confirm("Health Connect isn't set up on this phone. Open the Play Store to install it?")) installHealthConnect().catch(() => {});
      return;
    }
    try {
      const ok = await connectHealthConnect();
      if (!ok) {
        setSyncError("Workouts permission wasn't given. Tap Connect again and allow Exercise.");
        return;
      }
      const next = { ...workoutSettings, healthConnect: true };
      updateWorkoutSettings({ healthConnect: true });
      await syncHealthConnect(next);
      setToast({ text: "Health Connect connected" });
    } catch (e) {
      setSyncError(`Couldn't connect: ${e.message || "unknown error"}`);
    }
  };

  // Sync again when you come back to the app (after a run in Strava, say).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (workoutSettings.healthConnect) syncHealthConnect();
      if (healthSettings.sleepSync) syncSleep();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workoutSettings.healthConnect, healthSettings.sleepSync, today, health.sleep]);

  const handleAddRegular = (r) => {
    const id = uid();
    setMeals((prev) => [{ id, time: nowTime(), loggedAt: Date.now(), source: "regular", status: "done", items: cloneItems(r.items) }, ...prev]);
    setShowLogSheet(false);
    setShowAllRegulars(false);
    setToast({ text: `Added ${r.title} · ${r.calories} kcal`, undoId: id });
  };

  const handleUndoToast = () => {
    if (toast && toast.undoId) setMeals((prev) => prev.filter((m) => m.id !== toast.undoId));
    setToast(null);
  };

  const handleDelete = (id) => {
    const meal = meals.find((m) => m.id === id);
    if (meal) mealPhotoPaths(meal).forEach(deletePhoto);
    photoCache.current.delete(id);
    setMeals((prev) => prev.filter((m) => m.id !== id));
  };

  const handleUpdateItemGrams = (mealId, itemIdx, newGrams) => {
    setMeals((prev) =>
      prev.map((m) => {
        if (m.id !== mealId) return m;
        const items = m.items.map((it, idx) => (idx === itemIdx ? recomputeItem(it, newGrams) : it));
        // Keep an exactly-counted item's new amount if the plate is re-read later.
        if (m.fixedRaw && itemIdx < m.fixedRaw.length) {
          const fixedRaw = m.fixedRaw.map((raw, idx) => {
            if (idx !== itemIdx || !raw.estimated_grams) return raw;
            const f = newGrams / raw.estimated_grams;
            return { ...raw, estimated_grams: newGrams, calories: raw.calories * f, protein_g: raw.protein_g * f, carbs_g: raw.carbs_g * f, fat_g: raw.fat_g * f, fiber_g: raw.fiber_g * f };
          });
          return { ...m, items, fixedRaw };
        }
        return { ...m, items };
      })
    );
  };

  const handleResetItem = (mealId, itemIdx) => {
    setMeals((prev) =>
      prev.map((m) => {
        if (m.id !== mealId) return m;
        const items = m.items.map((it, idx) => (idx === itemIdx ? recomputeItem(it, it.original_grams) : it));
        return { ...m, items };
      })
    );
  };

  const handleDayChanged = (date, remainingMeals) => {
    if (date === today) {
      setMeals(remainingMeals);
      return;
    }
    const totals = sumDay(remainingMeals);
    const next = { ...historySummary, [date]: { ...totals, mealCount: remainingMeals.length } };
    setHistorySummary(next);
    storageSet("history-summary", JSON.stringify(next)).catch(() => {});
  };

  const handleDeleteDays = async (dateKeys) => {
    const next = await deleteDays(dateKeys, historySummary);
    setHistorySummary(next);
    if (dateKeys.includes(today)) setMeals([]);
  };

  const handleDeleteAllHistory = async () => {
    if (!window.confirm("Delete ALL meal history and photos? Your goals and food names will be kept. This can't be undone.")) return;
    const allDays = Object.keys(historySummary);
    if (!allDays.includes(today)) allDays.push(today);
    const next = await deleteDays(allDays, historySummary);
    setHistorySummary(next);
    setMeals([]);
    setShowGoals(false);
  };

  const saveFoodDictionary = async (next) => {
    setFoodDictionary(next);
    try {
      await storageSet("food-dictionary", JSON.stringify(next));
    } catch (e) {
      console.error("Could not save food dictionary", e);
    }
  };

  const handleRemoveFood = (fromName) => {
    saveFoodDictionary(foodDictionary.filter((f) => f.from !== fromName));
  };

  const handleConfirmItem = (mealId, itemIdx) => {
    setMeals((prev) =>
      prev.map((m) => {
        if (m.id !== mealId) return m;
        const items = m.items.map((it, idx) => (idx === itemIdx ? { ...it, needs_confirm: false } : it));
        return { ...m, items };
      })
    );
  };

  const handleRenameItem = async (mealId, itemIdx, newName) => {
    const per100 = await fetchNutrition(newName);
    const meal = meals.find((m) => m.id === mealId);
    const item = meal && meal.items[itemIdx];
    const fromName = item ? (item.ai_name || item.name).trim() : null;
    if (fromName) {
      const key = fromName.toLowerCase();
      const others = foodDictionary.filter((f) => f.from.trim().toLowerCase() !== key);
      if (key === newName.trim().toLowerCase()) {
        saveFoodDictionary(others);
      } else {
        saveFoodDictionary([{ from: fromName, to: newName.trim() }, ...others]);
      }
    }
    const perGram = {
      calories: (per100.calories || 0) / 100,
      protein: (per100.protein_g || 0) / 100,
      carbs: (per100.carbs_g || 0) / 100,
      fat: (per100.fat_g || 0) / 100,
      fiber: (per100.fiber_g || 0) / 100,
    };
    setMeals((prev) =>
      prev.map((m) => {
        if (m.id !== mealId) return m;
        const items = m.items.map((it, idx) =>
          idx === itemIdx
            ? recomputeItem({ ...it, name: newName, ai_name: it.ai_name || it.name, perGram, needs_confirm: false, flags: [], flagsOk: false }, it.estimated_grams)
            : it
        );
        return { ...m, items };
      })
    );
  };

  const handleSaveGoals = async (newGoals) => {
    setGoals(newGoals);
    setShowGoals(false);
    try {
      await storageSet("goals", JSON.stringify(newGoals));
    } catch (e) {
      console.error("Could not save goals", e);
    }
  };

  const handleResetToday = () => {
    if (!window.confirm("Clear all of today's meals and photos? This can't be undone.")) return;
    meals.forEach((m) => mealPhotoPaths(m).forEach(deletePhoto));
    setMeals([]);
    setShowGoals(false);
  };

  const pct = (val, goalVal) => Math.min(100, goalVal > 0 ? (val / goalVal) * 100 : 0);

  return (
    <div style={{ minHeight: "100vh", background: BG, fontFamily: "'Archivo', sans-serif", display: "flex", justifyContent: "center", padding: "20px 12px 120px 12px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=Archivo:wght@400;500;700;800&display=swap');
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        input[type="file"] { display: none; }
        input[type=number]::-webkit-inner-spin-button, input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
      `}</style>

      <div style={{ width: "100%", maxWidth: 420 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: 22, color: INK }}>Daily Value</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setShowPrefs(true)} style={{ background: "none", border: `2px solid ${INK}`, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }} aria-label="Food preferences">
              <UtensilsCrossed size={16} color={INK} />
            </button>
            <button onClick={() => setShowGoals(true)} style={{ background: "none", border: `2px solid ${INK}`, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }} aria-label="Edit goals">
              <Settings size={16} color={INK} />
            </button>
          </div>
        </div>

        <div style={{ display: "flex", marginBottom: 16, border: `2px solid ${INK}` }}>
          <button onClick={() => setTab("today")} style={{ flex: 1, padding: "10px 0", background: tab === "today" ? INK : PAPER, color: tab === "today" ? PAPER : INK, border: "none", fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            <CalendarDays size={14} /> TODAY
          </button>
          <button onClick={() => setTab("trends")} style={{ flex: 1, padding: "10px 0", background: tab === "trends" ? INK : PAPER, color: tab === "trends" ? PAPER : INK, border: "none", borderLeft: `2px solid ${INK}`, fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            <TrendingUp size={14} /> TRENDS
          </button>
          <button onClick={() => setTab("calendar")} style={{ flex: 1, padding: "10px 0", background: tab === "calendar" ? INK : PAPER, color: tab === "calendar" ? PAPER : INK, border: "none", borderLeft: `2px solid ${INK}`, fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            CALENDAR
          </button>
          <button onClick={() => setTab("coach")} style={{ flex: 1, padding: "10px 0", background: tab === "coach" ? INK : PAPER, color: tab === "coach" ? PAPER : INK, border: "none", borderLeft: `2px solid ${INK}`, fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            COACH
          </button>
        </div>

        {tab === "today" ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: MUTED }}>
                {new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }).toUpperCase()}
              </div>
            </div>

            {!prefs.set && !prefs.dismissed && !nudgeLater && (
              <PrefsNudge onSetUp={() => setShowPrefs(true)} onDismiss={handleDismissNudge} onLater={() => setNudgeLater(true)} />
            )}
            <RegularsStrip regulars={regulars} onAdd={handleAddRegular} onShowAll={() => setShowAllRegulars(true)} />

            <div style={{ background: PAPER, border: `3px solid ${INK}`, padding: 16, marginBottom: 20 }}>
              <Rule thick />
              <div style={{ paddingTop: 10, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: MUTED }}>TOTAL TODAY</div>
                  <div style={{ fontFamily: "'Fraunces', serif", fontSize: 48, fontWeight: 700, color: INK, lineHeight: 1 }}>{Math.round(dayTotals.calories)}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: INK }}>KCAL OF {goals.calories}</div>
                </div>
                <div style={{ textAlign: "right", fontSize: 11, color: MUTED, fontWeight: 700 }}>
                  {meals.filter((m) => m.status === "done").length} MEAL{meals.filter((m) => m.status === "done").length !== 1 ? "S" : ""} LOGGED
                </div>
              </div>
              <div style={{ height: 10, background: "#E8E4D8", width: "100%", marginTop: 10 }}>
                <div style={{ height: "100%", width: `${pct(dayTotals.calories, goals.calories)}%`, background: INK, transition: "width 0.4s ease" }} />
              </div>

              <div style={{ marginTop: 16 }}>
                <Rule />
                <div style={{ paddingTop: 12 }}>
                  <MacroBar label="Protein" grams={dayTotals.protein} maxGrams={goals.protein} color={MACRO_COLORS.protein} />
                  <MacroBar label="Carbs" grams={dayTotals.carbs} maxGrams={goals.carbs} color={MACRO_COLORS.carbs} />
                  <MacroBar label="Fat" grams={dayTotals.fat} maxGrams={goals.fat} color={MACRO_COLORS.fat} />
                  <MacroBar label="Fiber" grams={dayTotals.fiber} maxGrams={goals.fiber} color={MACRO_COLORS.fiber} />
                </div>
              </div>
            </div>

            <HealthCard
              rec={health}
              settings={healthSettings}
              weightChange={weightChange}
              onCheckIn={() => setHealthSheet("checkin")}
              onSymptoms={() => setHealthSheet("symptoms")}
              onWater={() => setHealthSheet("water")}
              onFast={() => setHealthSheet("fast")}
              onAddGlass={() => setWater(health.water + 1)}
            />

            <ActivityCard
              workouts={workouts}
              hc={{ connected: workoutSettings.healthConnect, available: hcAvailable, lastSync: workoutSettings.lastSync }}
              syncing={syncing}
              syncError={syncError}
              onAdd={() => setShowWorkoutSheet(true)}
              onRemove={handleRemoveWorkout}
              onConnect={handleConnectHealthConnect}
              onSync={() => syncHealthConnect()}
            />

            <div style={{ fontFamily: "'Archivo', sans-serif", fontSize: 11, fontWeight: 700, letterSpacing: 1, color: MUTED, marginBottom: 10 }}>MEALS</div>

            {meals.length === 0 && (
              <div style={{ border: "2px dashed #C9C4B4", padding: "30px 16px", textAlign: "center", color: "#A39E8F", fontSize: 13, fontFamily: "'Archivo', sans-serif" }}>
                No meals logged yet. Tap + Log a meal below, or the camera or mic beside it.
              </div>
            )}

            {meals.map((meal) => (
              <MealCard key={meal.id} meal={meal} maxAngles={MAX_ANGLES} onAddAngle={handleAddAngle} onOpenPhotos={(m) => setViewingPhotosOf(m.id)} onFlagAnswer={handleFlagAnswer} prefsInfo={{ allergies: prefs.allergies, vegDay: dietToday(prefs).vegDay }} onRetry={handleRetry} onDelete={handleDelete} onUpdateItemGrams={handleUpdateItemGrams} onResetItem={handleResetItem} onRenameItem={handleRenameItem} onConfirmItem={handleConfirmItem} />
            ))}

            <div style={{ fontFamily: "'Archivo', sans-serif", fontSize: 10, color: "#A39E8F", marginTop: 20, textAlign: "center", lineHeight: 1.5 }}>
              Estimates come from your photos or description — tap any weight above to correct it. Your data is saved on this device.
            </div>
          </>
        ) : tab === "trends" ? (
          <>
            <div style={{ display: "flex", border: `2px solid ${INK}`, marginBottom: 16 }}>
              {[["food", "FOOD"], ["health", "HEALTH"]].map(([id, label]) => (
                <button key={id} onClick={() => setTrendsView(id)} aria-pressed={trendsView === id} style={{ flex: 1, height: 38, background: trendsView === id ? INK : PAPER, color: trendsView === id ? PAPER : INK, border: "none", fontFamily: "'Archivo', sans-serif", fontSize: 11, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
                  {label}
                </button>
              ))}
            </div>
            {trendsView === "health"
              ? <HealthWeekView refreshKey={healthRefresh} waterGoal={healthSettings.waterGoal} />
              : <TrendsView historySummary={historySummary} goals={goals} onDayChanged={handleDayChanged} onDeleteDays={handleDeleteDays} />}
          </>
        ) : tab === "calendar" ? (
          <CalendarView historySummary={historySummary} onDayChanged={handleDayChanged} />
        ) : (
          <CoachView meals={meals} workouts={workouts} health={healthForCoach(health, healthSettings)} historySummary={historySummary} goals={goals} prefs={prefsForCoach(prefs)} savedMessages={coachMessages} onMessagesChange={setCoachMessages} />
        )}
      </div>

      {tab === "today" && !showLogSheet && !describeMode && !showAllRegulars && !viewingPhotosOf && !sheet && !showPrefs && !showWorkoutSheet && !healthSheet && (
        <LogDock onSnap={() => takePhoto(CameraSource.Camera)} onLog={() => setShowLogSheet(true)} onSpeak={() => setDescribeMode("voice")} />
      )}

      {showLogSheet && (
        <LogSheet
          regulars={regulars}
          onAddRegular={handleAddRegular}
          onShowAllRegulars={() => { setShowLogSheet(false); setShowAllRegulars(true); }}
          onSnap={() => takePhoto(CameraSource.Camera)}
          onSpeak={() => { setShowLogSheet(false); setDescribeMode("voice"); }}
          onGallery={() => takePhoto(CameraSource.Photos)}
          onType={() => { setShowLogSheet(false); setDescribeMode("text"); }}
          leftoversCount={kitchen.pots.length}
          onBarcode={() => { setShowLogSheet(false); setSheet("barcode"); }}
          onLeftovers={() => { setShowLogSheet(false); setSheet("leftovers"); }}
          onFamily={() => { setShowLogSheet(false); setSheet("family"); }}
          onClose={() => setShowLogSheet(false)}
        />
      )}

      {sheet === "barcode" && <BarcodeSheet products={kitchen.products} onAdd={handleAddPack} onClose={() => setSheet(null)} />}
      {sheet === "family" && <FamilySheet householdSize={kitchen.householdSize} knownFoods={foodDictionary} checks={checksFor(prefs)} onSave={handleFamilySave} onClose={() => setSheet(null)} />}
      {sheet === "leftovers" && <LeftoversSheet pots={kitchen.pots} onLog={handleEatLeftovers} onDiscard={handleDiscardPot} onClose={() => setSheet(null)} />}

      {showAllRegulars && <RegularsListSheet regulars={regulars} onAdd={handleAddRegular} onClose={() => setShowAllRegulars(false)} />}

      {describeMode && <DescribeSheet key={describeMode} mode={describeMode} onSubmit={handleDescribe} onClose={() => setDescribeMode(null)} />}

      {viewingPhotosOf && meals.find((m) => m.id === viewingPhotosOf) && (
        <PhotoViewer
          meal={meals.find((m) => m.id === viewingPhotosOf)}
          maxPhotos={MAX_ANGLES}
          onRemove={handleRemovePhoto}
          onAdd={handleAddAngle}
          onClose={() => setViewingPhotosOf(null)}
        />
      )}

      {toast && (
        <div role="status" style={{ position: "fixed", left: 12, right: 12, bottom: 104, zIndex: 70, display: "flex", justifyContent: "center" }}>
          <div style={{ width: "100%", maxWidth: 420, background: INK, color: PAPER, padding: "10px 12px", display: "flex", alignItems: "center", gap: 10, fontFamily: "'Archivo', sans-serif", fontSize: 13 }}>
            <span style={{ flex: 1 }}>{toast.text}</span>
            {toast.undoId && (
              <button onClick={handleUndoToast} style={{ minHeight: 36, background: "none", border: `1px solid ${PAPER}`, color: PAPER, padding: "0 10px", display: "flex", alignItems: "center", gap: 4, fontFamily: "'Archivo', sans-serif", fontSize: 11, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
                <Undo2 size={14} /> UNDO
              </button>
            )}
          </div>
        </div>
      )}

      {healthSheet === "checkin" && <CheckInSheet rec={health} lastWeight={lastWeight} sleepSync={healthSettings.sleepSync} onConnectSleep={handleConnectSleep} onSave={handleCheckIn} onSymptoms={() => setHealthSheet("symptoms")} onClose={() => setHealthSheet(null)} />}
      {healthSheet === "symptoms" && <SymptomsSheet rec={health} tempUnit={healthSettings.tempUnit} onSave={handleSymptoms} onUnit={(u) => updateHealthSettings({ tempUnit: u })} onClose={() => setHealthSheet(null)} />}
      {healthSheet === "water" && <WaterSheet rec={health} settings={healthSettings} onWater={setWater} onSettings={updateHealthSettings} onClose={() => setHealthSheet(null)} />}
      {healthSheet === "fast" && (
        <FastSheet
          rec={health}
          settings={healthSettings}
          specialDays={prefs.specialDays}
          onStartFast={handleStartFast}
          onEndFast={handleEndFast}
          onEditStart={(ms) => updateHealthSettings({ activeFast: { ...healthSettings.activeFast, startedAt: ms } })}
          onClose={() => setHealthSheet(null)}
        />
      )}

      {showWorkoutSheet && <WorkoutSheet weightKg={workoutSettings.weightKg} onSave={handleAddWorkout} onClose={() => setShowWorkoutSheet(false)} />}

      {showPrefs && <FoodPrefsSheet prefs={prefs} onSave={handleSavePrefs} onClose={() => setShowPrefs(false)} />}

      {showGoals && <GoalsModal prefsSummary={prefsSummary(prefs)} onOpenPrefs={() => { setShowGoals(false); setShowPrefs(true); }} goals={goals} onSave={handleSaveGoals} onClose={() => setShowGoals(false)} onResetToday={handleResetToday} foodDictionary={foodDictionary} onRemoveFood={handleRemoveFood} onDeleteAll={handleDeleteAllHistory} />}
    </div>
  );
}
