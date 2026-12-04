import React from "react";
import { INK } from "../theme.js";

export function Rule({ thick }) {
  return <div style={{ height: thick ? 6 : 2, background: INK, width: "100%" }} />;
}

export function MacroBar({ label, grams, maxGrams, color }) {
  const pct = maxGrams > 0 ? Math.min(100, (grams / maxGrams) * 100) : 0;
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: "'Archivo', sans-serif", fontSize: 12, fontWeight: 700, letterSpacing: 0.5, color: INK, marginBottom: 3 }}>
        <span>{label.toUpperCase()}</span>
        <span>{grams.toFixed(1)} / {maxGrams}g</span>
      </div>
      <div style={{ height: 8, background: "#E8E4D8", width: "100%" }}>
        <div style={{ height: "100%", width: `${pct}%`, background: color, transition: "width 0.4s ease" }} />
      </div>
    </div>
  );
}

// A progress ring with a label in the middle.
export function Ring({ frac, color, size = 64, stroke = 7, children }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const d = c * Math.max(0, Math.min(1, frac || 0));
  return (
    <span style={{ position: "relative", width: size, height: size, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ position: "absolute", inset: 0, transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8E4D8" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeDasharray={`${d} ${c}`} style={{ transition: "stroke-dasharray 0.6s ease" }} />
      </svg>
      <span style={{ position: "relative", fontFamily: "'Archivo', sans-serif", fontSize: 12, fontWeight: 800, color: INK }}>{children}</span>
    </span>
  );
}
