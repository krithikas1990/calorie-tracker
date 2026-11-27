import React from "react";
import { Camera, Mic, Plus } from "lucide-react";
import { INK, PAPER, BG } from "../theme.js";

const roundBtn = {
  width: 64, height: 64, flexShrink: 0, borderRadius: "50%", background: PAPER, border: `3px solid ${INK}`,
  boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: INK,
};

// Always-visible logging bar at the bottom of the Today screen:
// camera and mic skip straight to those, + opens every other way.
export function LogDock({ onSnap, onLog, onSpeak }) {
  return (
    <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, background: `linear-gradient(to top, ${BG} 70%, rgba(239,235,221,0))`, padding: "14px 12px 16px", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 420, display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={onSnap} aria-label="Snap a meal photo" style={roundBtn}>
          <Camera size={26} />
        </button>
        <button onClick={onLog} style={{ flex: 1, height: 68, background: INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, fontFamily: "'Archivo', sans-serif", fontSize: 15, fontWeight: 800, letterSpacing: 1, boxShadow: "4px 4px 0 #C9971F", cursor: "pointer" }}>
          <Plus size={26} /> LOG A MEAL
        </button>
        <button onClick={onSpeak} aria-label="Say what you ate" style={roundBtn}>
          <Mic size={26} />
        </button>
      </div>
    </div>
  );
}
