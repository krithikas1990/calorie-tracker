import React from "react";
import { Plus } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, HIGHLIGHT_TEXT } from "../theme.js";
import { regularSubtitle } from "../lib/regulars.js";
import { BottomSheet } from "./BottomSheet.jsx";

const font = "'Archivo', sans-serif";

function AddButton({ size = 40 }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, flexShrink: 0, background: INK, color: PAPER, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <Plus size={size * 0.5} />
    </span>
  );
}

function Header({ onShowAll }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
      <div style={{ fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, color: INK }}>ONE TAP · YOUR REGULARS</div>
      {onShowAll && (
        <button onClick={onShowAll} style={{ background: "none", border: "none", padding: "8px 0 8px 12px", fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, color: INK, textDecoration: "underline", cursor: "pointer" }}>
          ALL
        </button>
      )}
    </div>
  );
}

// Swipeable cards at the top of the Today screen.
export function RegularsStrip({ regulars, onAdd, onShowAll }) {
  if (regulars.length === 0) {
    return (
      <div style={{ border: "2px dashed #C9C4B4", padding: "10px 12px", marginBottom: 16, fontFamily: font, fontSize: 12, color: MUTED, lineHeight: 1.4 }}>
        <b style={{ color: INK }}>One-tap regulars</b> will show up here. Any meal you log twice becomes a one-tap add.
      </div>
    );
  }
  return (
    <div style={{ marginBottom: 16 }}>
      <Header onShowAll={onShowAll} />
      <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4, marginRight: -12 }}>
        {regulars.slice(0, 6).map((r) => (
          <button
            key={r.key}
            onClick={() => onAdd(r)}
            aria-label={`Add ${r.title}, ${r.calories} kcal`}
            style={{ flexShrink: 0, width: 150, minHeight: 112, boxSizing: "border-box", background: HIGHLIGHT, border: `3px solid ${INK}`, padding: 10, display: "flex", flexDirection: "column", gap: 6, textAlign: "left", cursor: "pointer", fontFamily: font, color: INK }}
          >
            <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: 1, color: HIGHLIGHT_TEXT }}>{regularSubtitle(r).split(" · ")[0].toUpperCase()}</span>
            <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{r.title}</span>
            <span style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
              <span style={{ fontSize: 12, fontWeight: 700 }}>{r.calories} kcal</span>
              <AddButton size={36} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function RegularRow({ r, onAdd, last }) {
  return (
    <button
      onClick={() => onAdd(r)}
      aria-label={`Add ${r.title}, ${r.calories} kcal`}
      style={{ width: "100%", minHeight: 52, display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", borderBottom: last ? "none" : "1px dashed #B5A57C", padding: "4px 0", textAlign: "left", cursor: "pointer", fontFamily: font, color: INK }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</span>
        <span style={{ display: "block", fontSize: 11, color: "#5E5A50" }}>{regularSubtitle(r)}</span>
      </span>
      <AddButton />
    </button>
  );
}

// Highlighted panel at the top of the Log a meal sheet.
export function RegularsPanel({ regulars, onAdd, onShowAll }) {
  if (regulars.length === 0) return null;
  const top = regulars.slice(0, 3);
  return (
    <div style={{ background: HIGHLIGHT, border: `3px solid ${INK}`, padding: "10px 12px", marginBottom: 12 }}>
      <Header onShowAll={regulars.length > 3 ? onShowAll : null} />
      {top.map((r, i) => <RegularRow key={r.key} r={r} onAdd={onAdd} last={i === top.length - 1} />)}
    </div>
  );
}

// "Same as usual": every regular, most likely for this time of day first.
export function RegularsListSheet({ regulars, onAdd, onClose }) {
  return (
    <BottomSheet title="Same as usual" onClose={onClose}>
      <div style={{ fontFamily: font, fontSize: 12, color: MUTED, marginBottom: 10 }}>
        Meals you've logged at least twice. Tap one to add it to today.
      </div>
      <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: "4px 12px" }}>
        {regulars.map((r, i) => <RegularRow key={r.key} r={r} onAdd={onAdd} last={i === regulars.length - 1} />)}
      </div>
    </BottomSheet>
  );
}
