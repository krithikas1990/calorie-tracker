import React from "react";
import { Camera, Mic, Image as ImageIcon, ScanBarcode, Type, Soup } from "lucide-react";
import { INK, PAPER, MUTED } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { RegularsPanel } from "./Regulars.jsx";

const font = "'Archivo', sans-serif";

function BigButton({ icon: Icon, label, onClick }) {
  return (
    <button onClick={onClick} style={{ height: 84, background: INK, color: PAPER, border: "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
      <Icon size={28} />
      {label}
    </button>
  );
}

function SmallButton({ icon: Icon, label, onClick, soon, badge }) {
  return (
    <button
      onClick={soon ? undefined : onClick}
      disabled={soon}
      aria-label={soon ? `${label}, coming soon` : label}
      style={{ position: "relative", height: 56, border: `2px solid ${soon ? "#B9B3A3" : INK}`, background: PAPER, color: soon ? "#8F8A7C" : INK, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, fontFamily: font, fontSize: 9, fontWeight: 800, letterSpacing: 0.5, cursor: soon ? "default" : "pointer" }}
    >
      <Icon size={18} />
      {label}
      {soon && <span style={{ position: "absolute", top: -8, right: -4, background: "#E8E4D8", color: "#5E5A50", border: "1px solid #B9B3A3", fontSize: 8, padding: "1px 4px" }}>SOON</span>}
      {badge && <span style={{ position: "absolute", top: -9, right: -5, background: "#B23A48", color: PAPER, border: `1.5px solid ${PAPER}`, fontSize: 8, fontWeight: 800, padding: "2px 5px" }}>{badge}</span>}
    </button>
  );
}

// "Log a meal": regulars first, then the two easiest ways (photo, voice),
// then the rest: gallery, barcode, typing, leftovers, and a whole family meal.
export function LogSheet({ regulars, leftoversCount = 0, onAddRegular, onShowAllRegulars, onSnap, onSpeak, onGallery, onType, onBarcode, onLeftovers, onFamily, onClose }) {
  return (
    <BottomSheet title="Log a meal" onClose={onClose}>
      <div style={{ display: "flex", border: `2px solid ${INK}`, marginBottom: 12 }}>
        <div style={{ flex: 1, height: 40, display: "flex", alignItems: "center", justifyContent: "center", background: INK, color: PAPER, fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>JUST ME</div>
        <button onClick={onFamily} style={{ flex: 1, height: 40, background: PAPER, border: "none", color: INK, fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
          WHOLE FAMILY MEAL
        </button>
      </div>

      <RegularsPanel regulars={regulars} onAdd={onAddRegular} onShowAll={onShowAllRegulars} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginBottom: 10 }}>
        <BigButton icon={Camera} label="SNAP MEAL" onClick={onSnap} />
        <BigButton icon={Mic} label="SAY IT" onClick={onSpeak} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, marginTop: 4 }}>
        <SmallButton icon={ImageIcon} label="GALLERY" onClick={onGallery} />
        <SmallButton icon={ScanBarcode} label="BARCODE" onClick={onBarcode} />
        <SmallButton icon={Type} label="TYPE" onClick={onType} />
        <SmallButton icon={Soup} label="LEFTOVERS" onClick={onLeftovers} badge={leftoversCount > 0 ? `${leftoversCount} LEFT` : null} />
      </div>

      <div style={{ fontFamily: font, fontSize: 11, color: MUTED, marginTop: 12, lineHeight: 1.4 }}>
        Tip: for a better portion estimate, add a side view after the first photo (up to 3 angles).
      </div>
    </BottomSheet>
  );
}
