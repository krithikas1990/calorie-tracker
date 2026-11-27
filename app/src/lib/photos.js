import { Filesystem, Directory } from "@capacitor/filesystem";
import { storageGet, storageSet, storageDelete } from "../storage.js";

// Meal photos are saved as files on the device, so they survive app restarts.
export const PHOTO_DIR = "meal-photos";

export async function savePhoto(id, base64) {
  const path = `${PHOTO_DIR}/${id}.jpg`;
  await Filesystem.writeFile({ path, data: base64, directory: Directory.Data, recursive: true });
  return path;
}

export async function loadPhoto(path) {
  const { data } = await Filesystem.readFile({ path, directory: Directory.Data });
  if (typeof data === "string") return `data:image/jpeg;base64,${data}`;
  return URL.createObjectURL(data);
}

// The photo as plain base64 (no data: prefix), for sending again to the
// backend when you add another angle after reopening the app.
export async function readPhotoBase64(path) {
  const { data } = await Filesystem.readFile({ path, directory: Directory.Data });
  if (typeof data === "string") return data;
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(new Error("Could not read photo"));
    reader.readAsDataURL(data);
  });
}

export async function deletePhoto(path) {
  try {
    await Filesystem.deleteFile({ path, directory: Directory.Data });
  } catch (e) {}
}

// Deletes the given days completely: meals, photos, and their summary entries.
export async function deleteDays(dateKeys, historySummary) {
  const nextSummary = { ...historySummary };
  for (const key of dateKeys) {
    try {
      const d = await storageGet(`day:${key}`);
      const parsed = d && d.value ? JSON.parse(d.value) : [];
      for (const m of parsed) for (const p of mealPhotoPaths(m)) await deletePhoto(p);
    } catch (e) {}
    try { await storageDelete(`day:${key}`); } catch (e) {}
    delete nextSummary[key];
  }
  await storageSet("history-summary", JSON.stringify(nextSummary));
  return nextSummary;
}

// Every photo file a meal owns (the first photo plus any extra angles).
export function mealPhotoPaths(meal) {
  return [meal.photoPath, ...(meal.extraPhotoPaths || [])].filter(Boolean);
}
