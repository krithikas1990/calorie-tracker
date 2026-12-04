import React from "react";
import { Plus } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, MACRO_COLORS } from "../theme.js";
import { MOODS, SLEEP_QUALITY, minutesText, fastElapsedMin, isFever, whenText } from "../lib/health.js";

const font = "'Archivo', sans-serif";

function Tile({ label, value, sub, onClick, badge, children }) {
  return (
    <div style={{ position: "relative" }}>
      <button onClick={onClick} style={{ width: "100%", minHeight: 76, boxSizing: "border-box", background: PAPER, border: `2px solid ${INK}`, padding: "8px 10px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2, textAlign: "left", cursor: "pointer", fontFamily: font, color: INK }}>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>{label}</span>
        <span style={{ fontFamily: "'Fraunces', serif", fontSize: 18, fontWeight: 700, lineHeight: 1.15 }}>{value}</span>
        <span style={{ fontSize: 11, color: "#3D3A33" }}>{sub}</span>
      </button>
      {badge && <span aria-hidden="true" style={{ position: "absolute", right: 10, top: 10, width: 10, height: 10, borderRadius: "50%", background: MACRO_COLORS.protein }} />}
      {children}
    </div>
  );
}

const linkStyle = { background: "none", border: "none", padding: "4px 0", textAlign: "left", fontFamily: font, fontSize: 12, fontWeight: 700, textDecoration: "underline", color: INK, cursor: "pointer" };

// "How are you today?" (mock H1): water every day up top; fasting only as a strip while one runs.
export function HealthCard({ rec, settings, weightChange, onCheckIn, onSymptoms, onWater, onFast, onAddGlass }) {
  const fast = settings.activeFast;
  const sym = rec.symptoms[0];
  const feverish = isFever(rec.temperature);
  const goal = settings.waterGoal;
  const times = rec.waterTimes || [];
  const lastGlass = rec.water && times.length ? new Date(times[times.length - 1]).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : null;

  return (
    <div style={{ background: HIGHLIGHT, border: `3px solid ${INK}`, padding: 12, marginBottom: 20, display: "flex", flexDirection: "column", gap: 10, fontFamily: font, color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700 }}>How are you today?</div>
        <button onClick={onCheckIn} style={{ background: "none", border: "none", padding: "8px 0 8px 8px", fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, textDecoration: "underline", color: INK, cursor: "pointer" }}>CHECK IN</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
        <div style={{ gridColumn: "span 2", position: "relative" }}>
          <button onClick={onWater} style={{ width: "100%", minHeight: 84, boxSizing: "border-box", background: PAPER, border: `2px solid ${INK}`, padding: "10px 74px 10px 12px", display: "flex", flexDirection: "column", alignItems: "stretch", gap: 4, textAlign: "left", cursor: "pointer", fontFamily: font, color: INK }}>
            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>WATER · EVERY DAY</span>
            <span style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{rec.water} of {goal} glasses</span>
            <span aria-hidden="true" style={{ display: "flex", gap: 3 }}>
              {Array.from({ length: Math.max(goal, rec.water) }, (_, i) => <span key={i} style={{ flex: 1, height: 6, background: i < rec.water ? "#4A7FA7" : "#E3D6B8" }} />)}
            </span>
            <span style={{ fontSize: 11, color: "#3D3A33" }}>{lastGlass ? `last glass ${lastGlass}` : rec.water ? "tap for details" : "tap + after each glass"}</span>
          </button>
          <button onClick={onAddGlass} aria-label="Add a glass of water" style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", width: 52, height: 52, background: INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
            <Plus size={26} />
          </button>
        </div>
        <Tile label="SLEEP" value={rec.sleep ? minutesText(rec.sleep.minutes) : "–"} sub={rec.sleep ? (rec.sleep.quality != null ? `quality: ${SLEEP_QUALITY[rec.sleep.quality].toLowerCase()}` : rec.sleep.source && rec.sleep.source !== "manual" ? `from ${rec.sleep.source}` : "tap to rate") : "tap to add"} onClick={onCheckIn} />
        <Tile label="WEIGHT" value={rec.weight ? `${rec.weight} kg` : "–"} sub={weightChange || (rec.weight ? "logged today" : "once or twice a week")} onClick={onCheckIn} />
        <Tile label="MOOD" value={rec.mood != null ? MOODS[rec.mood] : "–"} sub={rec.checkedInAt ? `checked in ${new Date(rec.checkedInAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "tap to add"} onClick={onCheckIn} />
        <Tile
          label="SYMPTOMS"
          value={sym ? sym.name : feverish ? "Fever" : "None"}
          sub={sym ? `${sym.severity.toLowerCase()} · ${whenText(sym.when)}${rec.symptoms.length > 1 ? ` · +${rec.symptoms.length - 1}` : ""}` : rec.temperature ? `${rec.temperature.value} °${rec.temperature.unit}` : rec.notes && rec.notes.length ? `${rec.notes.length} note${rec.notes.length > 1 ? "s" : ""} today` : "tap if unwell"}
          badge={Boolean(sym) || feverish}
          onClick={onSymptoms}
        />
      </div>
      {fast && (
        <button onClick={onFast} style={{ background: INK, color: PAPER, border: "none", minHeight: 44, padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: font, cursor: "pointer" }}>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>FASTING · {fast.type.toUpperCase()}</span>
          <span style={{ fontFamily: "'Fraunces', serif", fontSize: 16, fontWeight: 700 }}>{minutesText(fastElapsedMin(fast))} ›</span>
        </button>
      )}
      <div style={{ display: "flex", flexDirection: "column" }}>
        <button onClick={onSymptoms} style={linkStyle}>Feeling unwell? Add temperature or a symptom</button>
        {!fast && <button onClick={onFast} style={linkStyle}>Fasting today? Start a fast timer</button>}
      </div>
    </div>
  );
}
