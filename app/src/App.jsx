import React, { useState, useRef, useMemo, useEffect } from "react";
import { App as CapApp } from "@capacitor/app";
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
import { MealCard } from "./components/MealCard.jsx";
import { GoalsModal } from "./components/GoalsModal.jsx";
import { CalendarView } from "./components/CalendarView.jsx";
import { TrendsView } from "./components/TrendsView.jsx";
import { CoachView } from "./components/CoachView.jsx";
import { RegularsListSheet } from "./components/Regulars.jsx";
import { LogSheet } from "./components/LogSheet.jsx";
import { DescribeSheet } from "./components/DescribeSheet.jsx";
import { PhotoViewer } from "./components/PhotoViewer.jsx";
import { BarcodeSheet } from "./components/BarcodeSheet.jsx";
import { FamilySheet } from "./components/FamilySheet.jsx";
import { LeftoversSheet } from "./components/LeftoversSheet.jsx";
import { FoodPrefsSheet, PrefsNudge } from "./components/FoodPrefsSheet.jsx";
import { WorkoutSheet } from "./components/WorkoutSheet.jsx";
import { ActivityCard } from "./components/ActivityCard.jsx";
import { HomeCard, UsualBox, MissedNote } from "./components/HomeCard.jsx";
import { PopCard } from "./components/PopCard.jsx";
import { DietDetail } from "./components/DietDetail.jsx";
import { DayMeals } from "./components/DayMeals.jsx";
import { Welcome, greeting } from "./components/Welcome.jsx";
import { loadHistory, slotStats, estimateDay, dayFraction, missedMeals, averageDays, slotStamp, mealSlot, SLOT_TIME } from "./lib/estimate.js";
import { dietScore, contributors } from "./lib/dietscore.js";
import { workOutGoals } from "./lib/goals.js";
import { slotForHour } from "./lib/regulars.js";
import { burnedTotal } from "./lib/workouts.js";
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
  const [viewDay, setViewDay] = useState(null); // a past day opened from the calendar (its meals are in `meals`)
  const [pastSlot, setPastSlot] = useState("lunch"); // which meal new entries on that past day are
  const [pop, setPop] = useState(null); // "diet" | "meals" | "activity" | null
  const [showWelcome, setShowWelcome] = useState(true);
  const [history, setHistory] = useState([]); // past days' meals, for estimates
  const [historyVersion, setHistoryVersion] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const photoCache = useRef(new Map()); // meal id -> base64 photos sent so far
  const mealDay = useRef(new Map()); // meal id -> the day it belongs to
  const nextSlot = useRef(null); // slot for the next meal logged today (from "Log dinner")
  const storageQueue = useRef(Promise.resolve());
  const hiddenAt = useRef(null);
  const activeDay = viewDay || today;
  const activeDayRef = useRef(activeDay);
  activeDayRef.current = activeDay;
  const viewDayRef = useRef(viewDay);
  viewDayRef.current = viewDay;
  const analysisRun = useRef(new Map()); // meal id -> latest request number

  // If the app stays open past midnight, switch to the new day instead of
  // saving yesterday's meals under the new date.
  useEffect(() => {
    const checkDate = async () => {
      const now = dateKey();
      if (now === today) return;
      if (viewDayRef.current) { setToday(now); return; } // a past day is open; today reloads when it closes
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
    const day = activeDay;
    if (day !== today && meals.length === 0 && !historySummary[day]) return; // just looking at an empty past day
    const totals = sumDay(meals);
    const doneCount = meals.filter((m) => m.status === "done").length;
    const nextSummary = { ...historySummary, [day]: { ...totals, mealCount: doneCount } };
    setHistorySummary(nextSummary);
    (async () => {
      try {
        await storageSet(`day:${day}`, JSON.stringify(meals));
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

  // Past days' meals for estimating meals you didn't log. Reloaded on a new
  // day and after a past day is edited.
  useEffect(() => {
    if (!loaded || viewDay) return;
    loadHistory(historySummary, today).then(setHistory).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today, viewDay, historyVersion]);

  // Estimates depend on the time of day (dinner counts as missed after 10 pm).
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 5 * 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const stats = useMemo(() => slotStats(history, new Date(clock)), [history, clock]);
  const missed = useMemo(() => missedMeals(history, new Date(clock)), [history, clock]);
  const dayEst = useMemo(() => estimateDay(meals, stats, goals, activeDay, new Date(clock)), [meals, stats, goals, activeDay, clock]);
  const score = useMemo(() => dietScore(dayEst.total, goals, dayFraction(meals, activeDay, new Date(clock))), [dayEst, goals, meals, activeDay, clock]);
  const sources = useMemo(() => contributors(meals, dayEst.estimates), [meals, dayEst]);
  const averages = useMemo(() => ({ 30: averageDays(historySummary, 30, today), 60: averageDays(historySummary, 60, today), 90: averageDays(historySummary, 90, today) }), [historySummary, today]);
  const regularsFor = (slot) => regulars.filter((r) => r.mainSlot === slot);

  // New meals: today at the current time, or on an open past day at the
  // usual time of the meal you picked.
  const addNewMeal = (id, fields, slot) => {
    let stamp;
    if (viewDay) {
      stamp = { ...slotStamp(viewDay, slot || pastSlot), slot: slot || pastSlot };
    } else {
      const s = slot || nextSlot.current;
      stamp = { time: nowTime(), loggedAt: Date.now(), ...(s ? { slot: s } : {}) };
    }
    nextSlot.current = null;
    mealDay.current.set(id, activeDay);
    setMeals((prev) => [{ id, ...stamp, ...fields }, ...prev]);
  };

  // Updates a meal that may still be working out after you've moved to
  // another day: the change then goes straight to that day's saved meals.
  const patchMeal = (id, fn) => {
    const day = mealDay.current.get(id);
    if (!day || day === activeDayRef.current) {
      setMeals((prev) => prev.map((m) => (m.id === id ? fn(m) : m)));
      return;
    }
    storageQueue.current = storageQueue.current.then(async () => {
      try {
        const d = await storageGet(`day:${day}`);
        const list = d && d.value ? JSON.parse(d.value) : [];
        const next = list.map((m) => (m.id === id ? fn(m) : m));
        await storageSet(`day:${day}`, JSON.stringify(next));
        const totals = sumDay(next);
        setHistorySummary((h) => {
          const n = { ...h, [day]: { ...totals, mealCount: next.filter((m) => m.status === "done").length } };
          storageSet("history-summary", JSON.stringify(n)).catch(() => {});
          return n;
        });
      } catch (e) {}
    });
  };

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
      patchMeal(id, (m) => ({ ...m, status: "done", items: fixedItems, error: null, note: undefined }));
      return;
    }
    const run = (analysisRun.current.get(id) || 0) + 1;
    analysisRun.current.set(id, run);
    patchMeal(id, (m) => ({ ...m, status: "loading", error: null }));
    try {
      const counted = fixedRaw.map((it) => ({ name: it.name, grams: it.estimated_grams }));
      const result = photos.length > 0
        ? await analyzeMealImage(photos, foodDictionary, description, counted, checksFor(prefs))
        : await describeMeal(description || "", foodDictionary, checksFor(prefs));
      if (analysisRun.current.get(id) !== run) return; // a newer photo superseded this
      const items = [...fixedItems, ...normalizeItems(result.items)];
      if (items.length === 0) throw new Error(result.note || "Couldn't find any food. Try another photo or name the dishes.");
      patchMeal(id, (m) => ({ ...m, status: "done", items, note: result.note }));
    } catch (err) {
      if (analysisRun.current.get(id) !== run) return;
      patchMeal(id, (m) => ({ ...m, status: "error", error: err.message || "Analysis failed" }));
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
      patchMeal(id, (m) => ({ ...m, imageUrl }));
    }
    try {
      const path = await savePhoto(isFirst ? id : `${id}-${index + 1}`, base64);
      patchMeal(id, (m) => (isFirst ? { ...m, photoPath: path } : { ...m, extraPhotoPaths: [...(m.extraPhotoPaths || []), path] }));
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
      addNewMeal(id, { source: "photo", status: "loading", items: [] });
    }

    let base64;
    try {
      base64 = await fileToBase64(file);
    } catch (err) {
      if (!existing) patchMeal(id, (m) => ({ ...m, status: "error", error: err.message || "Could not read photo" }));
      return;
    }

    const earlier = existing ? await photosForMeal(existing) : [];
    if (earlier.length >= MAX_ANGLES) return;
    const photos = [...earlier, base64];
    photoCache.current.set(id, photos);
    patchMeal(id, (m) => ({ ...m, angleCount: photos.length }));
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
    addNewMeal(id, { source, description: text, status: "loading", items: [] });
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
      patchMeal(id, (m) => ({ ...m, angleCount: photos.length }));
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
    addNewMeal(id, { source, fixedRaw, status: plateFile ? "loading" : "done", items: normalizeItems(fixedRaw) });
    if (!plateFile) {
      if (toastText) setToast({ text: toastText });
      return;
    }
    try {
      const base64 = await fileToBase64(plateFile);
      photoCache.current.set(id, [base64]);
      patchMeal(id, (m) => ({ ...m, angleCount: 1 }));
      await storePhoto(id, base64, 0, plateFile);
      await analyseMeal(id, [base64], undefined, fixedRaw);
    } catch (e) {
      patchMeal(id, (m) => ({ ...m, status: "done", items: normalizeItems(fixedRaw) }));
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
    if (patch.weight && goals.auto && goals.profile) {
      const profile = { ...goals.profile, weightKg: patch.weight };
      const worked = workOutGoals(profile);
      if (worked) handleSaveGoals({ ...worked, auto: true, profile }, true);
    }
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

  const handleAddRegular = (r, slot) => {
    const id = uid();
    addNewMeal(id, { source: "regular", status: "done", items: cloneItems(r.items) }, slot);
    setShowLogSheet(false);
    setShowAllRegulars(false);
    setToast({ text: `Added ${r.title} · ${r.calories} kcal`, undoId: id });
  };

  // "I skipped dinner": stops it being estimated.
  const handleSkip = (slot) => {
    addNewMeal(uid(), { status: "skipped", items: [] }, slot);
    setToast({ text: `Marked ${slot} as skipped` });
  };
  const handleUnskip = (id) => setMeals((prev) => prev.filter((m) => m.id !== id));

  // "Log dinner" from an estimate: the next meal you log is that meal.
  const handleLogSlot = (slot) => {
    if (viewDay) setPastSlot(slot);
    else nextSlot.current = slot;
    setPop(null);
    setShowLogSheet(true);
  };

  // ---- a past day opened from the calendar ----
  const readDay = async (day) => {
    try {
      const d = await storageGet(`day:${day}`);
      return d && d.value ? JSON.parse(d.value) : [];
    } catch (e) {
      return [];
    }
  };
  const openDay = async (day) => {
    if (day === today) { closeDay(); setTab("today"); return; }
    setLoaded(false);
    const list = await readDay(day);
    const have = new Set(list.filter((m) => m.status === "done" || m.status === "skipped").map((m) => (m.status === "skipped" ? m.slot : mealSlot(m))));
    setPastSlot(["breakfast", "lunch", "dinner"].find((s) => !have.has(s)) || "lunch");
    setViewDay(day);
    setMeals(list);
    setLoaded(true);
  };
  async function closeDay() {
    if (!viewDayRef.current) return;
    setLoaded(false);
    const list = await readDay(today);
    setViewDay(null);
    setMeals(list);
    setLoaded(true);
    setHistoryVersion((n) => n + 1);
  }
  const goTab = (t) => {
    if (viewDay) closeDay();
    setPop(null);
    setTab(t);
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
    if (date === activeDay) {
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
    if (dateKeys.includes(activeDay)) setMeals([]);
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

  const handleSaveGoals = async (newGoals, quiet) => {
    setGoals(newGoals);
    setShowGoals(false);
    if (!quiet) setToast({ text: `Goals saved · ${newGoals.calories} kcal a day` });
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

  // Android Back: closes whatever is open, then goes to Today, then to the
  // welcome screen; only Back on the welcome screen leaves the app.
  const backRef = useRef(() => {});
  backRef.current = () => {
    if (showWelcome) { CapApp.exitApp(); return; }
    if (viewingPhotosOf) return setViewingPhotosOf(null);
    if (describeMode) return setDescribeMode(null);
    if (sheet) return setSheet(null);
    if (showAllRegulars) return setShowAllRegulars(false);
    if (showLogSheet) return setShowLogSheet(false);
    if (healthSheet) return setHealthSheet(null);
    if (showWorkoutSheet) return setShowWorkoutSheet(false);
    if (showPrefs) return setShowPrefs(false);
    if (showGoals) return setShowGoals(false);
    if (pop) return setPop(null);
    if (viewDay) return closeDay();
    if (tab !== "today") return setTab("today");
    setShowWelcome(true);
  };
  useEffect(() => {
    let handle;
    CapApp.addListener("backButton", () => backRef.current()).then((h) => { handle = h; }).catch(() => {});
    return () => { if (handle) handle.remove(); };
  }, []);

  // The welcome screen also comes back after 15 minutes away.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") { hiddenAt.current = Date.now(); return; }
      setClock(Date.now());
      if (hiddenAt.current && Date.now() - hiddenAt.current > 15 * 60000) { setShowWelcome(true); setPop(null); }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const activity = {
    minutes: Math.round(workouts.reduce((a, w) => a + (Number(w.minutes) || 0), 0)),
    burned: burnedTotal(workouts),
    what: workouts.length ? String(workouts[0].name || "workout").toLowerCase() : "",
  };
  const homeUsual = (() => {
    if (viewDay) return null;
    if (dayEst.estimates.length) {
      const slot = dayEst.estimates[0].slot;
      return { slot, missing: true, options: regularsFor(slot).slice(0, 2) };
    }
    const slot = slotForHour(new Date(clock).getHours());
    const has = meals.some((m) => (m.status === "done" || m.status === "skipped") && (m.status === "skipped" ? m.slot : mealSlot(m)) === slot);
    return has ? null : { slot, missing: false, options: regularsFor(slot).slice(0, 2) };
  })();
  const renderMeal = (meal) => (
    <MealCard meal={meal} maxAngles={MAX_ANGLES} onAddAngle={handleAddAngle} onOpenPhotos={(m) => setViewingPhotosOf(m.id)} onFlagAnswer={handleFlagAnswer} prefsInfo={{ allergies: prefs.allergies, vegDay: dietToday(prefs).vegDay }} onRetry={handleRetry} onDelete={handleDelete} onUpdateItemGrams={handleUpdateItemGrams} onResetItem={handleResetItem} onRenameItem={handleRenameItem} onConfirmItem={handleConfirmItem} />
  );
  const dayMeals = (emptyText) => (
    <DayMeals meals={meals} day={dayEst} renderMeal={renderMeal} regularsFor={regularsFor} onAddRegular={handleAddRegular} onLogSlot={handleLogSlot} onSkip={handleSkip} onUnskip={handleUnskip} emptyText={emptyText} />
  );
  const loggedCount = meals.filter((m) => m.status === "done").length;

  return (
    <div style={{ minHeight: "100vh", background: BG, fontFamily: "'Archivo', sans-serif", display: "flex", justifyContent: "center", padding: "20px 12px 48px 12px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=Archivo:wght@400;500;700;800&display=swap');
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes popIn { from { opacity: 0; transform: scale(0.86) translateY(24px); } to { opacity: 1; transform: none; } }
        @keyframes flipIn { from { opacity: 0.2; transform: perspective(1000px) rotateY(-100deg) scale(0.9); } 60% { opacity: 1; } to { opacity: 1; transform: perspective(1000px) rotateY(0deg) scale(1); } }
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
          <button onClick={() => goTab("today")} style={{ flex: 1, padding: "10px 0", background: tab === "today" ? INK : PAPER, color: tab === "today" ? PAPER : INK, border: "none", fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            <CalendarDays size={14} /> TODAY
          </button>
          <button onClick={() => goTab("trends")} style={{ flex: 1, padding: "10px 0", background: tab === "trends" ? INK : PAPER, color: tab === "trends" ? PAPER : INK, border: "none", borderLeft: `2px solid ${INK}`, fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            <TrendingUp size={14} /> TRENDS
          </button>
          <button onClick={() => goTab("calendar")} style={{ flex: 1, padding: "10px 0", background: tab === "calendar" ? INK : PAPER, color: tab === "calendar" ? PAPER : INK, border: "none", borderLeft: `2px solid ${INK}`, fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            CALENDAR
          </button>
          <button onClick={() => goTab("coach")} style={{ flex: 1, padding: "10px 0", background: tab === "coach" ? INK : PAPER, color: tab === "coach" ? PAPER : INK, border: "none", borderLeft: `2px solid ${INK}`, fontWeight: 800, fontSize: 12, letterSpacing: 1, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: "'Archivo', sans-serif" }}>
            COACH
          </button>
        </div>

        {tab === "today" ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
              <div style={{ fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700, color: INK }}>{greeting(new Date(clock))}</div>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: MUTED }}>
                {new Date().toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }).toUpperCase()}
              </div>
            </div>

            {!prefs.set && !prefs.dismissed && !nudgeLater && (
              <PrefsNudge onSetUp={() => setShowPrefs(true)} onDismiss={handleDismissNudge} onLater={() => setNudgeLater(true)} />
            )}

            <HomeCard
              day={dayEst}
              goals={goals}
              score={score}
              activity={activity}
              health={health}
              waterGoal={healthSettings.waterGoal}
              fast={healthSettings.activeFast}
              on={{
                calories: () => setPop("meals"),
                diet: () => setPop("diet"),
                activity: () => setPop("activity"),
                water: () => setHealthSheet("water"),
                addGlass: () => { setWater(health.water + 1); setToast({ text: `${health.water + 1} of ${healthSettings.waterGoal} glasses` }); },
                checkIn: () => setHealthSheet("checkin"),
                symptoms: () => setHealthSheet("symptoms"),
                fast: () => setHealthSheet("fast"),
                photo: () => takePhoto(CameraSource.Camera),
                say: () => setDescribeMode("voice"),
                type: () => setDescribeMode("text"),
                more: () => setShowLogSheet(true),
              }}
            />

            {homeUsual && <UsualBox {...homeUsual} onAdd={handleAddRegular} onSkip={handleSkip} onLog={handleLogSlot} />}
            <MissedNote missed={missed} />

            <div style={{ fontFamily: "'Archivo', sans-serif", fontSize: 10, color: "#A39E8F", marginTop: 12, textAlign: "center", lineHeight: 1.5 }}>
              Tap any number for the details. Your data is saved on this phone.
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
          viewDay ? (
            <div>
              <button onClick={closeDay} style={{ background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 4, fontFamily: "'Archivo', sans-serif", fontSize: 11, fontWeight: 800, letterSpacing: 1, color: INK, padding: "8px 0", marginBottom: 6 }}>
                ‹ BACK TO CALENDAR
              </button>
              <div style={{ background: PAPER, border: `3px solid ${INK}`, padding: 14, marginBottom: 14, fontFamily: "'Archivo', sans-serif", color: INK }}>
                <div style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 700 }}>{new Date(`${viewDay}T00:00:00`).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" })}</div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 4 }}>
                  <span style={{ fontFamily: "'Fraunces', serif", fontSize: 32, fontWeight: 700, lineHeight: 1 }}>{Math.round(dayEst.total.calories).toLocaleString("en-IN")}</span>
                  {dayEst.isEstimated && <span style={{ fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700, color: "#C9971F" }}>*</span>}
                  <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>KCAL · DIET {score ? score.label.toUpperCase() : "–"}</span>
                </div>
                <div style={{ height: 2, background: INK, margin: "12px 0" }} />
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED, marginBottom: 6 }}>ADD A MEAL TO THIS DAY · WHICH MEAL?</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, marginBottom: 8 }}>
                  {Object.keys(SLOT_TIME).map((sl) => (
                    <button key={sl} onClick={() => setPastSlot(sl)} aria-pressed={pastSlot === sl} style={{ minHeight: 38, background: pastSlot === sl ? INK : PAPER, color: pastSlot === sl ? PAPER : INK, border: `2px solid ${INK}`, fontFamily: "'Archivo', sans-serif", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>{sl[0].toUpperCase() + sl.slice(1)}</button>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
                  {[["PHOTO", () => takePhoto(CameraSource.Prompt)], ["SAY IT", () => setDescribeMode("voice")], ["TYPE IT", () => setDescribeMode("text")], ["MORE", () => setShowLogSheet(true)]].map(([label, fn], i) => (
                    <button key={label} onClick={fn} style={{ minHeight: 48, background: i === 3 ? INK : PAPER, color: i === 3 ? PAPER : INK, border: `2px solid ${INK}`, fontFamily: "'Archivo', sans-serif", fontSize: 11, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>{label}</button>
                  ))}
                </div>
              </div>
              {dayMeals("Nothing logged on this day yet. Add a meal above.")}
            </div>
          ) : (
            <CalendarView historySummary={historySummary} onOpenDay={openDay} />
          )
        ) : (
          <CoachView meals={meals} workouts={workouts} health={healthForCoach(health, healthSettings)} historySummary={historySummary} goals={goals} prefs={prefsForCoach(prefs)} savedMessages={coachMessages} onMessagesChange={setCoachMessages} />
        )}
      </div>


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
          onClose={() => { setShowLogSheet(false); nextSlot.current = null; }}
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
        <div role="status" style={{ position: "fixed", left: 12, right: 12, bottom: 20, zIndex: 70, display: "flex", justifyContent: "center" }}>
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

      {pop === "diet" && (
        <PopCard title="Your diet today" anim="flip" accent="#3F7D4E" onClose={() => setPop(null)}>
          <DietDetail score={score} totals={dayEst.total} goals={goals} sources={sources} averages={averages} onSeeMeals={() => setPop("meals")} mealsLabel={`SEE TODAY'S MEALS (${loggedCount}${dayEst.estimates.length ? ` + ${dayEst.estimates.length} ESTIMATED` : ""})`} />
        </PopCard>
      )}
      {pop === "meals" && (
        <PopCard title="Today's meals" onClose={() => setPop(null)}>
          {dayMeals("No meals logged yet today. Use Photo, Say it or Type it on the home card.")}
        </PopCard>
      )}
      {pop === "activity" && (
        <PopCard title="Activity" accent="#C9971F" onClose={() => setPop(null)}>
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
        </PopCard>
      )}

      {showWelcome && (
        <Welcome
          snap={{ total: dayEst.total.calories, isEstimated: dayEst.isEstimated && !viewDay, goal: goals.calories, dietLabel: score && score.label, activeMin: activity.minutes, water: health.water, waterGoal: healthSettings.waterGoal }}
          onEnter={() => { setShowWelcome(false); setClock(Date.now()); }}
        />
      )}

      {showGoals && <GoalsModal weightNow={health.weight || (lastWeight && lastWeight.kg) || workoutSettings.weightKg} prefsSummary={prefsSummary(prefs)} onOpenPrefs={() => { setShowGoals(false); setShowPrefs(true); }} goals={goals} onSave={handleSaveGoals} onClose={() => setShowGoals(false)} onResetToday={handleResetToday} foodDictionary={foodDictionary} onRemoveFood={handleRemoveFood} onDeleteAll={handleDeleteAllHistory} />}
    </div>
  );
}
