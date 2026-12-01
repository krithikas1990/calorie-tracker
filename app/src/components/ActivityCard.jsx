import React from "react";
import { Plus, RefreshCw, X, Loader2, Activity } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, MACRO_COLORS } from "../theme.js";
import { burnedTotal } from "../lib/workouts.js";

const font = "'Archivo', sans-serif";

function timeText(ms) {
  return ms ? new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
}

// Today's workouts and calories burned. Burned is shown next to what you
// ate; your calorie goal stays the same.
export function ActivityCard({ workouts, hc, syncing, syncError, onAdd, onRemove, onConnect, onSync }) {
  const burned = burnedTotal(workouts);
  return (
    <div style={{ background: PAPER, border: `3px solid ${INK}`, padding: 14, marginBottom: 20, fontFamily: font, color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>ACTIVITY</div>
        <div style={{ fontSize: 12, fontWeight: 700 }}>
          Burned <span style={{ fontFamily: "'Fraunces', serif", fontSize: 20 }}>{burned}</span> kcal
        </div>
      </div>

      {workouts.length === 0 ? (
        <div style={{ fontSize: 12, color: MUTED, margin: "8px 0 10px", lineHeight: 1.4 }}>No workouts yet today.</div>
      ) : (
        <div style={{ margin: "6px 0 10px" }}>
          {workouts.map((w) => (
            <div key={w.id} style={{ minHeight: 48, display: "flex", alignItems: "center", gap: 10, borderBottom: "1px dashed #D8D3C4" }}>
              <Activity size={18} color={MUTED} aria-hidden="true" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{w.name}</div>
                <div style={{ fontSize: 11, color: MUTED }}>
                  {[timeText(w.startedAt), `${w.minutes} min`, w.distanceKm ? `${w.distanceKm} km` : null, w.effort ? w.effort.toLowerCase() : null].filter(Boolean).join(" · ")}
                  {w.source === "healthconnect" && <span style={{ marginLeft: 6, fontSize: 9, fontWeight: 800, letterSpacing: 0.5, background: "#E8E4D8", padding: "1px 4px", color: INK }}>{w.app.toUpperCase()}</span>}
                </div>
              </div>
              <span style={{ fontSize: 13, fontWeight: 800 }}>{w.kcal} kcal</span>
              <button onClick={() => onRemove(w)} aria-label={`Remove ${w.name}`} style={{ width: 36, height: 36, background: "none", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: MUTED }}>
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={onAdd} style={{ flex: 1, minHeight: 44, background: INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 12, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
          <Plus size={16} /> ADD WORKOUT
        </button>
        {hc.connected ? (
          <button onClick={onSync} disabled={syncing} style={{ minHeight: 44, padding: "0 12px", background: PAPER, color: INK, border: `2px solid ${INK}`, display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 800, cursor: "pointer" }}>
            {syncing ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} SYNC
          </button>
        ) : null}
      </div>

      {!hc.connected && hc.available !== false && (
        <button onClick={onConnect} style={{ width: "100%", marginTop: 8, padding: "10px 12px", background: HIGHLIGHT, border: `2px dashed ${INK}`, textAlign: "left", cursor: "pointer", fontFamily: font, color: INK }}>
          <span style={{ display: "block", fontSize: 13, fontWeight: 800 }}>Connect Health Connect</span>
          <span style={{ display: "block", fontSize: 11, color: "#3D3A33", marginTop: 2 }}>Brings in Strava runs, walks and rides, plus Samsung Health, Google Fit and watch workouts.</span>
        </button>
      )}
      {hc.connected && hc.lastSync && <div style={{ fontSize: 10, color: MUTED, marginTop: 6 }}>From Health Connect · synced {timeText(hc.lastSync)}</div>}
      {syncError && <div style={{ fontSize: 11, color: MACRO_COLORS.protein, marginTop: 6, lineHeight: 1.4 }}>{syncError}</div>}
    </div>
  );
}
