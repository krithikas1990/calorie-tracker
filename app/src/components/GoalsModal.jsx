import React, { useState } from "react";
import { X, ChevronRight } from "lucide-react";
import { MACRO_COLORS, INK, PAPER, MUTED, HIGHLIGHT } from "../theme.js";
import { ACTIVITY, AIMS, workOutGoals, aimNote } from "../lib/goals.js";

const font = "'Archivo', sans-serif";

function Seg({ options, value, onChange }) {
  return (
    <div style={{ display: "flex", border: `2px solid ${INK}` }}>
      {options.map((o, i) => (
        <button key={o.id} onClick={() => onChange(o.id)} aria-pressed={value === o.id} style={{ flex: 1, minHeight: 40, padding: "4px 2px", background: value === o.id ? INK : PAPER, color: value === o.id ? PAPER : INK, border: "none", borderLeft: i ? `2px solid ${INK}` : "none", fontFamily: font, fontSize: 11, fontWeight: 800, cursor: "pointer" }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function NumField({ label, unit, value, onChange, note }) {
  return (
    <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 13, color: INK, padding: "2px 0" }}>
      <span>{label}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <input type="text" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} in ${unit}`} style={{ width: 70, height: 38, border: "none", borderBottom: `2px dotted ${MUTED}`, background: "transparent", textAlign: "center", fontFamily: "'Fraunces', serif", fontSize: 18, fontWeight: 700, color: INK }} />
        <span style={{ fontSize: 11, color: MUTED, minWidth: 30 }}>{unit}{note ? ` · ${note}` : ""}</span>
      </span>
    </label>
  );
}

export function GoalsModal({ goals, weightNow, onSave, onClose, onResetToday, foodDictionary = [], onRemoveFood, onDeleteAll, prefsSummary, onOpenPrefs }) {
  const [draft, setDraft] = useState(goals);
  const saved = goals.profile || {};
  const [prof, setProf] = useState({
    age: saved.age ? String(saved.age) : "",
    heightCm: saved.heightCm ? String(saved.heightCm) : "",
    weightKg: weightNow ? String(weightNow) : saved.weightKg ? String(saved.weightKg) : "",
    sex: saved.sex || "",
    activity: saved.activity || "walking",
    aim: saved.aim || "stay",
  });
  const [ownOpen, setOwnOpen] = useState(goals.auto === false);
  const profile = { ...prof, age: Number(prof.age), heightCm: Number(prof.heightCm), weightKg: Number(prof.weightKg) };
  const worked = workOutGoals(profile);
  const setP = (k, v) => setProf((p) => ({ ...p, [k]: v }));

  const field = (key, label, unit) => (
    <div style={{ marginBottom: 12 }}>
      <label style={{ display: "block", fontSize: 11, fontWeight: 700, letterSpacing: 0.5, color: MUTED, marginBottom: 4 }}>
        {label.toUpperCase()} {unit ? `(${unit})` : ""}
      </label>
      <input
        type="number"
        min="0"
        value={draft[key]}
        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value === "" ? "" : Number(e.target.value) }))}
        style={{ width: "100%", border: `2px solid ${INK}`, padding: "8px 10px", fontSize: 15, fontWeight: 700, fontFamily: "'Archivo', sans-serif", background: PAPER, color: INK, boxSizing: "border-box" }}
      />
    </div>
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(26,26,26,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }}>
      <div style={{ background: PAPER, border: `3px solid ${INK}`, borderBottom: "none", width: "100%", maxWidth: 420, padding: 20, maxHeight: "85vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: 20, color: INK }}>Your daily goals</div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: INK }}>
            <X size={20} />
          </button>
        </div>
        {onOpenPrefs && (
          <button onClick={onOpenPrefs} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: 12, marginBottom: 16, background: HIGHLIGHT, border: `3px solid ${INK}`, textAlign: "left", cursor: "pointer", fontFamily: "'Archivo', sans-serif", color: INK }}>
            <span style={{ flex: 1 }}>
              <span style={{ display: "block", fontSize: 14, fontWeight: 800 }}>Food preferences</span>
              <span style={{ display: "block", fontSize: 12, color: "#3D3A33", marginTop: 2, lineHeight: 1.4 }}>
                {prefsSummary ? prefsSummary.line1 : "Diet, allergies, foods you don't eat"}
                {prefsSummary && prefsSummary.line2 && <><br /><span style={{ color: MACRO_COLORS.protein, fontWeight: 700 }}>{prefsSummary.line2}</span></>}
              </span>
            </span>
            <ChevronRight size={18} />
          </button>
        )}
        <div style={{ fontSize: 13, color: "#3D3A33", marginBottom: 10, lineHeight: 1.45 }}>Tell us a little about you and we'll work out the numbers. No maths needed.</div>
        <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
          <NumField label="Age" unit="years" value={prof.age} onChange={(v) => setP("age", v)} />
          <NumField label="Height" unit="cm" value={prof.heightCm} onChange={(v) => setP("heightCm", v)} />
          <NumField label="Weight" unit="kg" value={prof.weightKg} onChange={(v) => setP("weightKg", v)} note={weightNow ? "from check-in" : ""} />
          <div style={{ fontSize: 12, fontWeight: 700 }}>Body</div>
          <Seg options={[{ id: "woman", label: "Woman" }, { id: "man", label: "Man" }]} value={prof.sex} onChange={(v) => setP("sex", v)} />
          <div style={{ fontSize: 12, fontWeight: 700 }}>How active are you?</div>
          <Seg options={ACTIVITY} value={prof.activity} onChange={(v) => setP("activity", v)} />
          <div style={{ fontSize: 12, fontWeight: 700 }}>Goal</div>
          <Seg options={AIMS} value={prof.aim} onChange={(v) => setP("aim", v)} />
        </div>
        {worked ? (
          <div style={{ background: HIGHLIGHT, border: `3px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 }}>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: INK }}>YOUR DAY, WORKED OUT</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontFamily: "'Fraunces', serif", fontSize: 32, fontWeight: 700, lineHeight: 1 }}>{worked.calories.toLocaleString("en-IN")}</span>
              <span style={{ fontSize: 12, fontWeight: 700 }}>KCAL A DAY</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, fontSize: 12, textAlign: "center" }}>
              <span><b style={{ color: MACRO_COLORS.protein }}>{worked.protein} g</b><br />protein</span>
              <span><b style={{ color: MACRO_COLORS.carbs }}>{worked.carbs} g</b><br />carbs</span>
              <span><b style={{ color: MACRO_COLORS.fat }}>{worked.fat} g</b><br />fat</span>
              <span><b style={{ color: "#4A7FA7" }}>{worked.fiber} g</b><br />fibre</span>
            </div>
            <div style={{ fontSize: 11, color: MUTED, lineHeight: 1.45 }}>That's {aimNote(profile)}. Updates by itself when your weight changes.</div>
          </div>
        ) : (
          <div style={{ fontSize: 12, color: MUTED, marginBottom: 10 }}>Fill in age, height, weight and body to see your numbers.</div>
        )}
        <button
          disabled={!worked}
          onClick={() => worked && onSave({ ...worked, auto: true, profile })}
          style={{ width: "100%", background: INK, color: PAPER, border: "none", padding: "13px 0", fontWeight: 800, fontSize: 13, letterSpacing: 1, cursor: worked ? "pointer" : "default", fontFamily: font, opacity: worked ? 1 : 0.4 }}
        >
          USE THESE GOALS
        </button>

        <button onClick={() => setOwnOpen((o) => !o)} style={{ width: "100%", background: "none", border: "none", padding: "14px 0 6px", fontFamily: font, fontSize: 12, fontWeight: 700, textDecoration: "underline", color: INK, cursor: "pointer" }}>
          {ownOpen ? "Hide my own numbers" : "I'd rather set my own numbers"}
        </button>
        {ownOpen && (
          <div style={{ marginTop: 6 }}>
            {field("calories", "Calories", "kcal")}
            {field("protein", "Protein", "g")}
            {field("carbs", "Carbs", "g")}
            {field("fat", "Fat", "g")}
            {field("fiber", "Fiber", "g")}
            <button
              onClick={() => onSave({ calories: Number(draft.calories) || 0, protein: Number(draft.protein) || 0, carbs: Number(draft.carbs) || 0, fat: Number(draft.fat) || 0, fiber: Number(draft.fiber) || 0, auto: false, profile: goals.profile })}
              style={{ width: "100%", background: PAPER, color: INK, border: `2px solid ${INK}`, padding: "12px 0", fontWeight: 800, fontSize: 13, letterSpacing: 1, cursor: "pointer", fontFamily: font, marginTop: 6 }}
            >
              SAVE MY OWN NUMBERS
            </button>
          </div>
        )}
        <button
          onClick={onResetToday}
          style={{ width: "100%", background: "none", color: MACRO_COLORS.protein, border: `1px solid ${MACRO_COLORS.protein}`, padding: "10px 0", fontWeight: 700, fontSize: 12, letterSpacing: 0.5, cursor: "pointer", fontFamily: "'Archivo', sans-serif", marginTop: 10 }}
        >
          CLEAR TODAY'S MEALS
        </button>
        <button
          onClick={onDeleteAll}
          style={{ width: "100%", background: "none", color: MACRO_COLORS.protein, border: `1px solid ${MACRO_COLORS.protein}`, padding: "10px 0", fontWeight: 700, fontSize: 12, letterSpacing: 0.5, cursor: "pointer", fontFamily: "'Archivo', sans-serif", marginTop: 8 }}
        >
          DELETE ALL HISTORY
        </button>

        <div style={{ marginTop: 20 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5, color: MUTED, marginBottom: 6 }}>MY FOOD NAMES</div>
          {foodDictionary.length === 0 ? (
            <div style={{ fontSize: 12, color: "#A39E8F" }}>Rename a food item in any meal and it will be remembered here.</div>
          ) : (
            foodDictionary.map((f) => (
              <div key={f.from} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "6px 0", borderTop: "1px dashed #D8D3C4", fontSize: 12, color: INK }}>
                <span><strong>{f.to}</strong> <span style={{ color: MUTED }}>(AI said "{f.from}")</span></span>
                <button onClick={() => onRemoveFood(f.from)} style={{ background: "none", border: "none", cursor: "pointer", color: MUTED, padding: 2 }} aria-label={`Forget ${f.to}`}>
                  <X size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
