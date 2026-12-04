import React, { useState } from "react";
import { INK, PAPER, MUTED, MACRO_COLORS } from "../theme.js";
import { Ring } from "./ui.jsx";
import { scoreColor } from "../lib/dietscore.js";

const font = "'Archivo', sans-serif";
const NUTRIENTS = [
  { key: "protein", label: "Protein", color: MACRO_COLORS.protein },
  { key: "carbs", label: "Carbs", color: MACRO_COLORS.carbs },
  { key: "fat", label: "Fat", color: MACRO_COLORS.fat },
  { key: "fiber", label: "Fibre", color: "#4A7FA7" },
];

// The back of the Diet card: why the day got its rating, each nutrient
// with the foods that gave it, and a dashed line for your usual average.
export function DietDetail({ score, totals, goals, sources, averages, onSeeMeals, mealsLabel }) {
  const [span, setSpan] = useState(30);
  const avg = averages[span];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, fontFamily: font, color: INK }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Ring frac={score ? score.score / 10 : 0} color={scoreColor(score && score.score)} size={56} stroke={6}>{score ? `${score.score}/10` : "–"}</Ring>
        <div>
          <div style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{score ? `${score.label} day` : "Nothing logged yet"}</div>
          <div style={{ fontSize: 12, color: "#3D3A33" }}>{score ? (score.reason === "nicely balanced" ? "Nicely balanced" : `Mostly fine, ${score.reason}`) : "Log a meal and this fills in."}</div>
        </div>
      </div>

      {score && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13, lineHeight: 1.4 }}>
          {[...score.checks].sort((a, b) => Number(a.ok) - Number(b.ok)).map((c) => (
            <div key={c.key}><b style={{ color: c.ok ? "#3F7D4E" : MACRO_COLORS.protein }}>{c.ok ? "✓" : "!"}</b> {c.text}</div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", border: `2px solid ${INK}` }}>
        {[30, 60, 90].map((n, i) => (
          <button key={n} onClick={() => setSpan(n)} aria-pressed={span === n} style={{ flex: 1, height: 34, background: span === n ? INK : PAPER, color: span === n ? PAPER : INK, border: "none", borderLeft: i ? `2px solid ${INK}` : "none", fontFamily: font, fontSize: 10, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
            {i === 0 ? "VS " : ""}{n} DAYS
          </button>
        ))}
      </div>

      {NUTRIENTS.map((n) => {
        const today = totals[n.key] || 0;
        const goal = goals[n.key] || 1;
        const w = Math.min(100, (today / goal) * 100);
        const a = avg ? Math.min(100, (avg[n.key] / goal) * 100) : null;
        const src = sources[n.key] || [];
        return (
          <div key={n.key} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
              <b>{n.label}</b>
              <span>{Math.round(today)} of {goal} g{avg ? <span style={{ color: MUTED }}> · usual {Math.round(avg[n.key])} g</span> : null}</span>
            </div>
            <div style={{ position: "relative", height: 10, background: "#E8E4D8" }}>
              <div style={{ height: 10, width: `${w}%`, background: n.color, transition: "width 0.5s ease" }} />
              {a != null && <span title={`${span}-day average`} style={{ position: "absolute", top: -3, left: `calc(${a}% - 1px)`, height: 16, borderLeft: `2px dashed ${INK}` }} />}
            </div>
            <div style={{ fontSize: 11, color: MUTED }}>
              {src.length ? <>From: {src.map((s, i) => <span key={i}>{i ? " · " : ""}{s.estimated ? "*" : ""}{s.name} {s.g} g</span>)}</> : "Nothing yet"}
            </div>
          </div>
        );
      })}

      <div style={{ fontSize: 11, color: MUTED, display: "flex", alignItems: "center", gap: 6, lineHeight: 1.4 }}>
        <span style={{ height: 12, borderLeft: `2px dashed ${INK}`, flexShrink: 0 }} />
        {avg ? `dashed line = your average over the last ${span} days (${avg.days} days logged)` : `no logged days in the last ${span} days to compare with yet`} · * = estimated
      </div>

      <button onClick={onSeeMeals} style={{ height: 46, background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>{mealsLabel}</button>
    </div>
  );
}
