import React, { useState, useEffect } from "react";
import { Trash2, Plus, Loader2, Camera } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT } from "../theme.js";
import { loadPhoto, mealPhotoPaths } from "../lib/photos.js";
import { BottomSheet } from "./BottomSheet.jsx";

const font = "'Archivo', sans-serif";

function OnePhoto({ path, fallbackUrl, label }) {
  const [src, setSrc] = useState(path ? null : fallbackUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (path) {
      loadPhoto(path)
        .then((url) => { if (!cancelled) setSrc(url); })
        .catch(() => { if (!cancelled) setFailed(true); });
    }
    return () => { cancelled = true; };
  }, [path]);

  const box = { width: "100%", height: 260, border: `2px solid ${INK}`, boxSizing: "border-box", background: "#2A2925" };
  if (failed) {
    return (
      <div style={{ ...box, background: "#E8E4D8", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, color: MUTED, fontFamily: font, fontSize: 12 }}>
        <Camera size={24} /> This photo couldn't be loaded
      </div>
    );
  }
  if (!src) {
    return <div style={{ ...box, display: "flex", alignItems: "center", justifyContent: "center", color: PAPER }}><Loader2 size={24} className="spin" /></div>;
  }
  return <img src={src} alt={label} style={{ ...box, objectFit: "contain", display: "block" }} />;
}

// Every photo of a meal, large, each with its own Remove.
// Without onRemove / onAdd (past days) it is view-only.
export function PhotoViewer({ meal, maxPhotos = 3, onRemove, onAdd, onClose }) {
  const paths = mealPhotoPaths(meal);
  const count = paths.length || (meal.imageUrl ? 1 : 0);
  const editable = Boolean(onRemove);
  const onlyPhotoOfPhotoMeal = count === 1 && !meal.description;

  const remove = (idx) => {
    const msg = onlyPhotoOfPhotoMeal
      ? "This is the meal's only photo. Removing it deletes the whole meal. Continue?"
      : "Remove this photo? Calories will be estimated again from what's left, so any portion edits you made will be reset.";
    if (window.confirm(msg)) onRemove(meal.id, idx);
  };

  return (
    <BottomSheet title={count === 1 ? "Photo of this meal" : `${count} photos of this meal`} onClose={onClose}>
      {count === 0 && (
        <div style={{ fontFamily: font, fontSize: 13, color: MUTED, marginBottom: 12 }}>No photos on this meal.</div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {(paths.length ? paths : [null]).slice(0, count).map((p, i) => (
          <div key={p || "unsaved"}>
            <OnePhoto path={p} fallbackUrl={meal.imageUrl} label={`Photo ${i + 1} of ${count}`} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
              <div style={{ fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, color: MUTED }}>PHOTO {i + 1} OF {count}</div>
              {editable && meal.status !== "loading" && (
                <button onClick={() => remove(i)} style={{ minHeight: 40, padding: "0 12px", background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", gap: 6, fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, color: INK, cursor: "pointer" }}>
                  <Trash2 size={14} /> REMOVE
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {editable && meal.status === "loading" && (
        <div style={{ fontFamily: font, fontSize: 12, color: MUTED, marginTop: 12 }}>Still reading this meal. You can remove photos once it's done.</div>
      )}

      {onAdd && count < maxPhotos && meal.status !== "loading" && (
        <button onClick={() => onAdd(meal.id)} style={{ width: "100%", height: 52, marginTop: 16, background: HIGHLIGHT, border: `2px dashed ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, color: INK, cursor: "pointer" }}>
          <Plus size={16} /> ADD {count === 0 ? "A PHOTO" : "ANOTHER ANGLE"} ({count}/{maxPhotos})
        </button>
      )}
    </BottomSheet>
  );
}
