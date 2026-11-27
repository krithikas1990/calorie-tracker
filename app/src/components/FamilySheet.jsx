import React, { useState } from "react";
import { Camera, Image as ImageIcon, Minus, Plus, X, Loader2 } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, MACRO_COLORS } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { capturePhoto, CameraSource } from "../lib/capture.js";
import { fileToBase64, sumMeal } from "../lib/meals.js";
import { estimateCooked } from "../api.js";
import { katoriText, dishItem, roundHalf, currentSlot } from "../lib/kitchen.js";

const font = "'Archivo', sans-serif";
const SLOTS = [["breakfast", "Breakfast"], ["lunch", "Lunch"], ["dinner", "Dinner"]];
const btn = (primary) => ({
  minHeight: 44, padding: "0 12px", background: primary ? INK : PAPER, color: primary ? PAPER : INK, border: `2px solid ${INK}`,
  display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 0.5, cursor: "pointer",
});

function Stepper({ value, onChange, step = 0.5, min = 0, label, format = (v) => v }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <button onClick={() => onChange(Math.max(min, value - step))} aria-label={`Less ${label}`} style={{ width: 36, height: 36, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}><Minus size={16} /></button>
      <span style={{ minWidth: 76, textAlign: "center", fontFamily: font, fontSize: 13, fontWeight: 700 }}>{format(value)}</span>
      <button onClick={() => onChange(value + step)} aria-label={`More ${label}`} style={{ width: 36, height: 36, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}><Plus size={16} /></button>
    </div>
  );
}

// Whole family meal: step 1 what was cooked (photo of the pots and/or a
// list), step 2 your share. What's left in the pots becomes leftovers.
// Calls onSave({ slot, people, items, leftovers: [{ dish, katoris }] }).
export function FamilySheet({ householdSize, knownFoods, checks, onSave, onClose }) {
  const [step, setStep] = useState(1);
  const [slot, setSlot] = useState(currentSlot());
  const [photos, setPhotos] = useState([]); // [{ file, url }]
  const [text, setText] = useState("");
  const [dishes, setDishes] = useState([]);
  const [people, setPeople] = useState(householdSize || 4);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [note, setNote] = useState("");
  const [shares, setShares] = useState([]);
  const [saveLeftovers, setSaveLeftovers] = useState(true);

  const addPhoto = async (source) => {
    const file = await capturePhoto(source);
    if (file) setPhotos((p) => [...p, { file, url: URL.createObjectURL(file) }].slice(0, 3));
  };

  const estimate = async () => {
    setError(null);
    setBusy(true);
    try {
      const b64 = [];
      for (const p of photos) b64.push(await fileToBase64(p.file));
      const r = await estimateCooked({ photos: b64, text, knownFoods, checks });
      if (!r.dishes.length) throw new Error(r.note || "Couldn't make out any dishes. Try listing them.");
      setDishes((prev) => [...prev, ...r.dishes]);
      setNote(r.note || "");
      setPhotos([]);
      setText("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const goToShare = () => {
    setShares(dishes.map((d) => roundHalf(d.total_katoris / people)));
    setStep(2);
  };

  if (step === 2) {
    const plate = dishes.map((d, i) => dishItem(d, shares[i] || 0)).filter((it) => it.estimated_grams > 0);
    const totals = sumMeal(plate);
    const leftovers = dishes
      .map((d, i) => ({ dish: d, katoris: roundHalf(d.total_katoris - people * (shares[i] || 0)) }))
      .filter((l) => l.katoris > 0);
    return (
      <BottomSheet title="Your share" onClose={onClose}>
        <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 12 }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>STEP 2 OF 2</div>
            <div style={{ fontSize: 13, color: MUTED, marginTop: 2 }}>Starts at an equal share of {people}. Adjust to what you actually ate.</div>
          </div>
          <div style={{ background: INK, color: PAPER, padding: "10px 12px", display: "flex", alignItems: "baseline", gap: 10 }}>
            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>YOUR PLATE</span>
            <span style={{ fontFamily: "'Fraunces', serif", fontSize: 24, fontWeight: 700 }}>{Math.round(totals.calories)}</span>
            <span style={{ fontSize: 11, fontWeight: 700 }}>KCAL</span>
            <span style={{ marginLeft: "auto", fontSize: 11 }}>Protein {Math.round(totals.protein)} g · Fibre {Math.round(totals.fiber)} g</span>
          </div>
          <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: "4px 12px" }}>
            {dishes.map((d, i) => (
              <div key={i} style={{ minHeight: 56, display: "flex", alignItems: "center", gap: 8, borderBottom: i < dishes.length - 1 ? "1px dashed #C9C4B4" : "none" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{d.name}</div>
                  <div style={{ fontSize: 11, color: MUTED }}>of {katoriText(d.total_katoris)}</div>
                </div>
                <Stepper value={shares[i] || 0} label={d.name} format={(v) => (v === 0 ? "None" : katoriText(v))} onChange={(v) => setShares((s) => s.map((x, j) => (j === i ? v : x)))} />
              </div>
            ))}
          </div>

          {leftovers.length > 0 && (
            <div style={{ background: HIGHLIGHT, border: `2px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: "#6B4E0C" }}>LEFT IN THE POTS</div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{leftovers.map((l) => `${l.dish.name}, about ${katoriText(l.katoris)}`).join(" · ")}</div>
              <div style={{ fontSize: 11, color: "#3D3A33" }}>Guessed as if the others ate about what you did. You can change amounts when you eat them.</div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                <input type="checkbox" checked={saveLeftovers} onChange={(e) => setSaveLeftovers(e.target.checked)} style={{ width: 20, height: 20, accentColor: INK }} />
                Save as leftovers
              </label>
            </div>
          )}

          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setStep(1)} style={btn(false)}>BACK</button>
            <button
              onClick={() => onSave({ slot, people, items: plate, leftovers: saveLeftovers ? leftovers : [] })}
              disabled={plate.length === 0}
              style={{ ...btn(true), flex: 1, height: 52, opacity: plate.length ? 1 : 0.5 }}
            >
              SAVE MY MEAL
            </button>
          </div>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title="What was cooked?" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 12 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>STEP 1 OF 2</div>
          <div style={{ fontSize: 13, color: MUTED, marginTop: 2, lineHeight: 1.4 }}>Log the whole family meal once. Your share and the leftovers come from this.</div>
        </div>

        <div style={{ display: "flex", border: `2px solid ${INK}` }}>
          {SLOTS.map(([id, label]) => (
            <button key={id} onClick={() => setSlot(id)} aria-pressed={slot === id} style={{ flex: 1, height: 40, background: slot === id ? INK : PAPER, color: slot === id ? PAPER : INK, border: "none", fontFamily: font, fontSize: 12, fontWeight: 800, cursor: "pointer" }}>{label}</button>
          ))}
        </div>

        {dishes.length > 0 && (
          <>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>COOKED</div>
            <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: "4px 12px" }}>
              {dishes.map((d, i) => (
                <div key={i} style={{ minHeight: 56, display: "flex", alignItems: "center", gap: 8, borderBottom: i < dishes.length - 1 ? "1px dashed #C9C4B4" : "none" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: d.confident === false ? "#8A6510" : INK }}>{d.name}{d.confident === false ? " ?" : ""}</div>
                    <div style={{ fontSize: 11, color: MUTED }}>{Math.round(d.per_katori.calories)} kcal a katori</div>
                  </div>
                  <Stepper value={d.total_katoris} min={0.5} label={`${d.name} cooked`} format={katoriText} onChange={(v) => setDishes((ds) => ds.map((x, j) => (j === i ? { ...x, total_katoris: v } : x)))} />
                  <button onClick={() => setDishes((ds) => ds.filter((_, j) => j !== i))} aria-label={`Remove ${d.name}`} style={{ width: 36, height: 36, background: "none", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: INK }}><X size={16} /></button>
                </div>
              ))}
            </div>
            {note && <div style={{ fontSize: 11, color: MUTED }}>{note}</div>}
          </>
        )}

        <div style={{ background: dishes.length ? "transparent" : HIGHLIGHT, border: dishes.length ? "1px dashed #6B665C" : `3px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 800 }}>{dishes.length ? "Add more dishes" : "Snap the pots, or list the dishes"}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {photos.map((p, i) => (
              <div key={p.url} style={{ position: "relative" }}>
                <img src={p.url} alt={`Pot photo ${i + 1}`} style={{ width: 48, height: 48, objectFit: "cover", border: `2px solid ${INK}`, display: "block" }} />
                <button onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`} style={{ position: "absolute", top: -8, right: -8, width: 24, height: 24, borderRadius: "50%", background: INK, color: PAPER, border: `2px solid ${PAPER}`, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><X size={12} /></button>
              </div>
            ))}
            {photos.length < 3 && (
              <>
                <button onClick={() => addPhoto(CameraSource.Camera)} style={btn(false)}><Camera size={16} /> POTS</button>
                <button onClick={() => addPhoto(CameraSource.Photos)} style={btn(false)}><ImageIcon size={16} /> GALLERY</button>
              </>
            )}
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            placeholder="e.g. rice from 2 cups raw, rasam about 1.2 litres, kootu from 1 cup channa"
            aria-label="What was cooked"
            style={{ width: "100%", boxSizing: "border-box", border: `2px solid ${INK}`, padding: 8, fontFamily: font, fontSize: 14, background: PAPER, color: INK, resize: "vertical" }}
          />
          <button onClick={estimate} disabled={busy || (!photos.length && !text.trim())} style={{ ...btn(true), opacity: busy || (!photos.length && !text.trim()) ? 0.5 : 1 }}>
            {busy ? <><Loader2 size={16} className="spin" /> ESTIMATING…</> : "ESTIMATE WHAT WAS COOKED"}
          </button>
        </div>
        {error && <div style={{ fontSize: 12, color: MACRO_COLORS.protein }}>{error}</div>}

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 0" }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Eating now</div>
            <div style={{ fontSize: 11, color: MUTED }}>People sharing this meal</div>
          </div>
          <Stepper value={people} step={1} min={1} label="people" format={(v) => `${v} ${v === 1 ? "person" : "people"}`} onChange={setPeople} />
        </div>

        <button onClick={goToShare} disabled={dishes.length === 0} style={{ ...btn(true), height: 52, opacity: dishes.length ? 1 : 0.5 }}>
          NEXT: YOUR SHARE
        </button>
      </div>
    </BottomSheet>
  );
}
