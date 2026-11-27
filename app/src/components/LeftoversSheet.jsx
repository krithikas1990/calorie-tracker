import React, { useState } from "react";
import { Camera, Image as ImageIcon, X } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, MACRO_COLORS } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { capturePhoto, CameraSource } from "../lib/capture.js";
import { katoriText, dishItem, potOrigin, eatSoon } from "../lib/kitchen.js";
import { sumMeal } from "../lib/meals.js";

const font = "'Archivo', sans-serif";

function choicesFor(remaining) {
  const out = [0.5, 1, 2].filter((k) => k < remaining);
  out.push(remaining);
  return out;
}

// Leftovers are already cooked and counted, so no photo is needed: pick
// what you had. Calls onLog({ picks: [{ potId, katoris }], freshFile }),
// onDiscard(potId) for a pot that's finished or thrown away.
export function LeftoversSheet({ pots, onLog, onDiscard, onClose }) {
  const [picks, setPicks] = useState({}); // potId -> katoris
  const chosen = pots.filter((p) => picks[p.id] > 0);
  const items = chosen.map((p) => dishItem(p, picks[p.id]));
  const kcal = Math.round(sumMeal(items).calories);
  const summary = chosen.map((p) => `${katoriText(picks[p.id])} ${p.name.toLowerCase()}`).join(", ");
  const staying = chosen
    .map((p) => ({ p, left: p.remainingKatoris - picks[p.id] }))
    .filter((x) => x.left > 0)
    .map((x) => `${katoriText(x.left)} of ${x.p.name.toLowerCase()}`);

  const log = async (source) => {
    const freshFile = source ? await capturePhoto(source) : null;
    if (source && !freshFile) return;
    onLog({ picks: chosen.map((p) => ({ potId: p.id, katoris: picks[p.id] })), freshFile });
  };

  const discard = (pot) => {
    if (window.confirm(`Remove ${pot.name} from leftovers? Use this when it's finished or thrown away.`)) onDiscard(pot.id);
  };

  return (
    <BottomSheet title="Eat leftovers" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 12 }}>
        {pots.length === 0 ? (
          <div style={{ border: "2px dashed #C9C4B4", padding: "20px 14px", fontSize: 13, color: MUTED, lineHeight: 1.45, textAlign: "center" }}>
            No leftovers saved. When you log a <b>Whole family meal</b>, what's left in the pots shows up here.
          </div>
        ) : (
          <>
            <div style={{ fontSize: 13, color: MUTED }}>Already cooked and counted, so no photo needed. Pick what you had.</div>
            {pots.map((p) => {
              const picked = picks[p.id] || 0;
              const soon = eatSoon(p);
              return (
                <div key={p.id} style={{ background: PAPER, border: `${picked ? 3 : 2}px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 800 }}>{p.name}</div>
                      <div style={{ fontSize: 11, color: MUTED }}>{potOrigin(p)} · {katoriText(p.remainingKatoris)} left</div>
                    </div>
                    {soon && <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: 1, background: MACRO_COLORS.protein, color: PAPER, padding: "3px 6px" }}>USE TODAY</span>}
                    <button onClick={() => discard(p)} aria-label={`Remove ${p.name} from leftovers`} style={{ width: 32, height: 32, margin: "-6px -6px 0 0", background: "none", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: MUTED }}><X size={16} /></button>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {choicesFor(p.remainingKatoris).map((k) => {
                      const on = picked === k;
                      const label = k === p.remainingKatoris ? `All ${katoriText(k).replace(/ katoris?$/, "")}` : katoriText(k);
                      return (
                        <button key={k} onClick={() => setPicks((s) => ({ ...s, [p.id]: on ? 0 : k }))} aria-pressed={on} style={{ minHeight: 40, padding: "0 12px", background: on ? INK : PAPER, color: on ? PAPER : INK, border: `2px solid ${INK}`, fontFamily: font, fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div style={{ background: HIGHLIGHT, border: `2px solid ${INK}`, padding: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 800 }}>Had something fresh with it?</div>
              <div style={{ fontSize: 12, color: "#3D3A33", marginTop: 2, marginBottom: 8 }}>Add a photo; the leftovers stay as picked and we add the rest.</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                <button onClick={() => log(CameraSource.Camera)} disabled={!chosen.length} style={{ minHeight: 44, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: font, fontSize: 12, fontWeight: 800, opacity: chosen.length ? 1 : 0.5, cursor: "pointer" }}><Camera size={16} /> CAMERA</button>
                <button onClick={() => log(CameraSource.Photos)} disabled={!chosen.length} style={{ minHeight: 44, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: font, fontSize: 12, fontWeight: 800, opacity: chosen.length ? 1 : 0.5, cursor: "pointer" }}><ImageIcon size={16} /> GALLERY</button>
              </div>
            </div>

            {chosen.length > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700 }}>
                <span>{summary}</span><span>{kcal} kcal</span>
              </div>
            )}
            <button onClick={() => log(null)} disabled={!chosen.length} style={{ height: 52, background: chosen.length ? INK : "#B9B3A3", color: PAPER, border: "none", fontFamily: font, fontSize: 13, fontWeight: 800, letterSpacing: 1, cursor: chosen.length ? "pointer" : "default" }}>
              LOG LEFTOVERS
            </button>
            {staying.length > 0 && <div style={{ fontSize: 11, color: MUTED, textAlign: "center" }}>{staying.join(", ")} will stay in leftovers.</div>}
          </>
        )}
      </div>
    </BottomSheet>
  );
}
