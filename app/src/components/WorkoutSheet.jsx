import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { INK, PAPER, MUTED } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { ACTIVITIES, EFFORTS, estimateKcal } from "../lib/workouts.js";

const font = "'Archivo', sans-serif";
const MINUTES = [15, 30, 45, 60];
const label = { fontSize: 11, fontWeight: 800, letterSpacing: 1, color: MUTED, marginBottom: 6 };
const pick = (on) => ({
  minHeight: 44, padding: "0 12px", background: on ? INK : PAPER, color: on ? PAPER : INK, border: `2px solid ${INK}`,
  fontFamily: font, fontSize: 13, fontWeight: on ? 800 : 600, cursor: "pointer",
});

// Quick manual workout: what, how long, how hard. Calories are estimated
// from your weight (asked once), or typed in from your watch.
// Calls onSave({ name, activityId, minutes, effort, kcal, kcalFromWatch }, weightKg).
export function WorkoutSheet({ weightKg, onSave, onClose }) {
  const [activity, setActivity] = useState("walk");
  const [minutes, setMinutes] = useState(30);
  const [effort, setEffort] = useState(1);
  const [weight, setWeight] = useState(weightKg ? String(weightKg) : "");
  const [watchKcal, setWatchKcal] = useState("");

  const kg = Number(weight) || 0;
  const estimate = estimateKcal(activity, effort, minutes, kg);
  const typed = Math.round(Number(watchKcal) || 0);
  const kcal = typed > 0 ? typed : estimate;
  const name = (ACTIVITIES.find((a) => a.id === activity) || {}).label;
  const canSave = minutes > 0 && kcal > 0;

  return (
    <BottomSheet title="Add a workout" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <div style={label}>WHAT DID YOU DO?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {ACTIVITIES.map((a) => (
              <button key={a.id} onClick={() => setActivity(a.id)} aria-pressed={activity === a.id} style={pick(activity === a.id)}>{a.label}</button>
            ))}
          </div>
        </div>

        <div>
          <div style={label}>HOW LONG?</div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            {MINUTES.map((m) => (
              <button key={m} onClick={() => setMinutes(m)} aria-pressed={minutes === m} style={pick(minutes === m)}>{m} min</button>
            ))}
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <button onClick={() => setMinutes((m) => Math.max(5, m - 5))} aria-label="5 minutes less" style={{ ...pick(false), width: 44, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Minus size={16} /></button>
              <span style={{ minWidth: 56, textAlign: "center", fontSize: 14, fontWeight: 800 }}>{minutes} min</span>
              <button onClick={() => setMinutes((m) => m + 5)} aria-label="5 minutes more" style={{ ...pick(false), width: 44, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={16} /></button>
            </div>
          </div>
        </div>

        <div>
          <div style={label}>HOW HARD?</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
            {EFFORTS.map((e, i) => (
              <button key={e} onClick={() => setEffort(i)} aria-pressed={effort === i} style={pick(effort === i)}>{e}</button>
            ))}
          </div>
          <div style={{ fontSize: 11, color: MUTED, marginTop: 4 }}>Easy: you can sing. Moderate: you can talk. Hard: only a few words.</div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <label style={{ display: "block" }}>
            <div style={label}>YOUR WEIGHT (KG)</div>
            <input type="number" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 62" style={{ width: "100%", height: 44, boxSizing: "border-box", border: `2px solid ${INK}`, padding: "0 10px", fontFamily: font, fontSize: 15, fontWeight: 700, background: PAPER, color: INK }} />
          </label>
          <label style={{ display: "block" }}>
            <div style={label}>KCAL FROM WATCH</div>
            <input type="number" inputMode="numeric" value={watchKcal} onChange={(e) => setWatchKcal(e.target.value)} placeholder="optional" style={{ width: "100%", height: 44, boxSizing: "border-box", border: `2px solid ${INK}`, padding: "0 10px", fontFamily: font, fontSize: 15, fontWeight: 700, background: PAPER, color: INK }} />
          </label>
        </div>
        <div style={{ fontSize: 11, color: MUTED, marginTop: -8 }}>Weight is asked once and remembered. A watch's number is used instead of the estimate when you type one.</div>

        <div style={{ background: INK, color: PAPER, padding: "10px 12px", display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>BURNED</span>
          <span style={{ fontFamily: "'Fraunces', serif", fontSize: 24, fontWeight: 700 }}>{kcal || "–"}</span>
          <span style={{ fontSize: 11, fontWeight: 700 }}>KCAL</span>
          <span style={{ marginLeft: "auto", fontSize: 11 }}>{typed > 0 ? "from your watch" : kg ? "estimated" : "add your weight to estimate"}</span>
        </div>

        <button
          onClick={() => onSave({ name, activityId: activity, minutes, effort: EFFORTS[effort], kcal, kcalFromWatch: typed > 0 }, kg || null)}
          disabled={!canSave}
          style={{ height: 54, background: canSave ? INK : "#B9B3A3", color: PAPER, border: "none", fontFamily: font, fontSize: 13, fontWeight: 800, letterSpacing: 1, cursor: canSave ? "pointer" : "default" }}
        >
          ADD {name.toUpperCase()} · {minutes} MIN
        </button>
      </div>
    </BottomSheet>
  );
}
