import React from "react";
import { X } from "lucide-react";
import { INK, PAPER } from "../theme.js";

export function BottomSheet({ title, onClose, children }) {
  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, background: "rgba(26,26,26,0.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 60 }}
    >
      <div role="dialog" aria-label={title} style={{ background: PAPER, border: `3px solid ${INK}`, borderBottom: "none", width: "100%", maxWidth: 420, padding: "10px 16px 24px", maxHeight: "88vh", overflowY: "auto", boxSizing: "border-box" }}>
        <div style={{ width: 44, height: 4, background: "#C9C4B4", margin: "0 auto 8px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 700, fontSize: 22, color: INK }}>{title}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, background: "none", border: "none", cursor: "pointer", color: INK, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
