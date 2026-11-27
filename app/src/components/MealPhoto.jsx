import React, { useState, useEffect } from "react";
import { Camera, Mic, Type, Repeat, Package, CookingPot, Soup } from "lucide-react";
import { INK, MUTED } from "../theme.js";
import { loadPhoto, mealPhotoPaths } from "../lib/photos.js";

// The meal's first photo as a thumbnail. With onOpen, tapping it shows
// every photo of the meal; a badge says how many there are.
export function MealPhoto({ meal, onOpen }) {
  const [src, setSrc] = useState(meal.photoPath ? null : meal.imageUrl);
  const [failed, setFailed] = useState(false);

  // A typed or spoken meal can get its first photo later.
  useEffect(() => {
    if (!meal.photoPath && meal.imageUrl) { setSrc(meal.imageUrl); setFailed(false); }
    if (!meal.photoPath && !meal.imageUrl) setSrc(null); // last photo removed
  }, [meal.imageUrl, meal.photoPath]);

  useEffect(() => {
    let cancelled = false;
    if (meal.photoPath) {
      loadPhoto(meal.photoPath)
        .then((url) => { if (!cancelled) { setSrc(url); setFailed(false); } })
        .catch(() => { if (!cancelled) setFailed(true); });
    }
    return () => { cancelled = true; };
  }, [meal.photoPath]);

  const boxStyle = { width: 72, height: 72, border: `2px solid ${INK}`, flexShrink: 0 };

  if (failed || !src) {
    const Icon = { voice: Mic, text: Type, regular: Repeat, packaged: Package, family: CookingPot, leftovers: Soup }[meal.source] || Camera;
    return (
      <div style={{ ...boxStyle, display: "flex", alignItems: "center", justifyContent: "center", background: "#E8E4D8", color: MUTED }}>
        <Icon size={20} />
      </div>
    );
  }
  const count = Math.max(mealPhotoPaths(meal).length, 1);
  const img = <img src={src} alt="meal" onError={() => setFailed(true)} style={{ ...boxStyle, objectFit: "cover", display: "block", boxSizing: "border-box" }} />;
  if (!onOpen) return img;
  return (
    <button onClick={() => onOpen(meal)} aria-label={count > 1 ? `View the ${count} photos of this meal` : "View this photo"} style={{ position: "relative", padding: 0, border: "none", background: "none", cursor: "pointer", flexShrink: 0, alignSelf: "flex-start" }}>
      {img}
      {count > 1 && (
        <span aria-hidden="true" style={{ position: "absolute", right: -6, bottom: -6, background: INK, color: "#FAFAF7", fontFamily: "'Archivo', sans-serif", fontSize: 10, fontWeight: 800, padding: "2px 5px", border: "2px solid #FAFAF7" }}>
          {count}
        </span>
      )}
    </button>
  );
}
