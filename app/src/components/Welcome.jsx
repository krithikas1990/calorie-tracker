import React from "react";
import { Timer } from "lucide-react";
import { INK, PAPER, BG, MUTED } from "../theme.js";

const font = "'Archivo', sans-serif";
const serif = "'Fraunces', serif";
const fmt = (n) => Math.round(n).toLocaleString("en-IN");

export function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

// Shown each time the app opens (and after a long break): a calm start
// with how today is going. A tap anywhere goes in.
export function Welcome({ snap, onEnter }) {
  const pct = Math.min(100, (snap.total / snap.goal) * 100);
  return (
    <div role="dialog" aria-label="Welcome" onClick={onEnter} style={{ position: "fixed", inset: 0, zIndex: 80, background: BG, overflowY: "auto", cursor: "pointer", animation: "fadeIn 0.3s ease" }}>
      <div style={{ maxWidth: 420, minHeight: "100%", margin: "0 auto", boxSizing: "border-box", padding: "64px 28px 32px", display: "flex", flexDirection: "column", fontFamily: font, color: INK }}>
        <div style={{ width: 56, height: 56, border: `3px solid ${INK}`, background: PAPER, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Timer size={30} />
        </div>
        <div style={{ marginTop: 14, fontFamily: serif, fontSize: 44, fontWeight: 700, lineHeight: 1 }}>Daily Value</div>
        <div style={{ marginTop: 8, fontSize: 16, lineHeight: 1.45, color: "#3D3A33" }}>Learns your kitchen. Keeps your health data on your phone.</div>

        <div style={{ marginTop: 40, fontFamily: serif, fontSize: 28, fontWeight: 700 }}>{greeting()}</div>
        <div style={{ marginTop: 14, background: PAPER, border: `3px solid ${INK}`, padding: 14, display: "flex", flexDirection: "column", gap: 10, animation: "popIn 0.5s ease 0.1s both" }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>
            SO FAR TODAY · {new Date().toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }).toUpperCase()}
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span style={{ fontFamily: serif, fontSize: 34, fontWeight: 700, lineHeight: 1 }}>{fmt(snap.total)}{snap.isEstimated && <span style={{ color: "#C9971F" }}>*</span>}</span>
            <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1 }}>OF {fmt(snap.goal)} KCAL</span>
          </div>
          <div style={{ height: 8, background: "#E8E4D8" }}><div style={{ height: 8, width: `${pct}%`, background: INK }} /></div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13, color: "#3D3A33" }}>
            <span>Diet: <b>{snap.dietLabel || "–"}</b></span>
            <span>Active {snap.activeMin ? `${snap.activeMin} min` : "–"}</span>
            <span>{snap.water} of {snap.waterGoal} glasses</span>
          </div>
        </div>

        <div style={{ marginTop: "auto", paddingTop: 32, display: "flex", flexDirection: "column", gap: 10 }}>
          <button onClick={(e) => { e.stopPropagation(); onEnter(); }} style={{ height: 56, background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 14, fontWeight: 800, letterSpacing: 1, boxShadow: "4px 4px 0 #C9971F", cursor: "pointer" }}>OPEN TODAY</button>
          <div style={{ fontSize: 12, color: MUTED, textAlign: "center" }}>Tap anywhere to go in.</div>
        </div>
      </div>
    </div>
  );
}
