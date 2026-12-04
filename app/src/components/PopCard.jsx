import React from "react";
import { X } from "lucide-react";
import { INK, BG } from "../theme.js";

// A card that comes to the front over the Today screen: "flip" turns it
// over like a playing card, "pop" grows it into place.
export function PopCard({ title, onClose, anim = "pop", accent = "#C9971F", children }) {
  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, background: "rgba(26,26,26,0.5)", zIndex: 55, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "36px 14px 24px", overflowY: "auto", animation: "fadeIn 0.2s ease" }}
    >
      <div
        role="dialog"
        aria-label={title}
        style={{ width: "100%", maxWidth: 420, background: BG, border: `3px solid ${INK}`, boxShadow: `6px 6px 0 ${accent}`, padding: 14, boxSizing: "border-box", animation: `${anim === "flip" ? "flipIn" : "popIn"} 0.45s cubic-bezier(.2,.8,.3,1.1)`, transformOrigin: "center top" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <div style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 700, color: INK }}>{title}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, background: "none", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: INK, marginRight: -8 }}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
