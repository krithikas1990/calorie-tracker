import React from "react";
import { INK, PAPER, MUTED } from "../theme.js";
import { mealSlot, slotLabel, slotPlural } from "../lib/estimate.js";

const font = "'Archivo', sans-serif";
const AMBER = "#C9971F";
const ORDER = { breakfast: 0, lunch: 1, snack: 2, dinner: 3 };
const fmt = (n) => Math.round(n).toLocaleString("en-IN");

const small = { minHeight: 40, background: PAPER, border: `2px solid ${INK}`, padding: "0 8px", fontFamily: font, fontSize: 11, fontWeight: 800, color: INK, cursor: "pointer" };

// A day's meals in order, with a dashed box for each meal that wasn't
// logged (its estimate, and one tap to fill it in or mark it skipped).
export function DayMeals({ meals, day, renderMeal, regularsFor, onAddRegular, onLogSlot, onSkip, onUnskip, emptyText }) {
  const shown = meals.filter((m) => m.status !== "skipped");
  const skipped = meals.filter((m) => m.status === "skipped");
  const rows = [
    ...shown.map((m) => ({ kind: "meal", meal: m, order: ORDER[mealSlot(m)] ?? 1.5, t: m.loggedAt || 0 })),
    ...day.estimates.map((e) => ({ kind: "est", est: e, order: ORDER[e.slot] + 0.5, t: 0 })),
  ].sort((a, b) => a.order - b.order || a.t - b.t);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, fontFamily: font, color: INK }}>
      <div style={{ fontSize: 12 }}>
        Logged <b>{fmt(day.logged.calories)}</b>
        {day.isEstimated && <> + estimated <b style={{ color: AMBER }}>~{fmt(day.total.calories - day.logged.calories)}</b></>}
        {" "}= <b>{fmt(day.total.calories)} kcal</b>
      </div>

      {rows.length === 0 && <div style={{ border: "2px dashed #C9C4B4", padding: "20px 14px", textAlign: "center", color: MUTED, fontSize: 13 }}>{emptyText}</div>}

      {rows.map((r) => {
        if (r.kind === "meal") return <div key={r.meal.id}>{renderMeal(r.meal)}</div>;
        const e = r.est;
        const opts = regularsFor(e.slot).slice(0, 2);
        return (
          <div key={`est-${e.slot}`} style={{ border: `2px dashed ${AMBER}`, background: "#FBF4E2", padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>
              <span>{e.slot.toUpperCase()} · NOT LOGGED</span>
              <span style={{ color: AMBER }}>~{fmt(e.totals.calories)} KCAL *</span>
            </div>
            <div style={{ fontSize: 12, lineHeight: 1.4 }}>
              {e.basis === "history"
                ? <>Your {e.count} logged {slotPlural(e.slot)} in the last 30 days averaged {fmt(e.totals.calories)} kcal{e.names.length ? ` (most often ${e.names.join(" and ")})` : ""}, so that's added for now.</>
                : <>Not enough {slotPlural(e.slot)} logged yet to know your usual, so a typical {e.slot} for your goals is added for now.</>}
            </div>
            {opts.length > 0 && (
              <div style={{ display: "flex", gap: 6 }}>
                {opts.map((o) => (
                  <button key={o.key} onClick={() => onAddRegular(o, e.slot)} style={{ ...small, flex: 1, minWidth: 0, padding: "6px 8px", textAlign: "left", fontWeight: 500, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                    <span style={{ fontSize: 12, lineHeight: 1.3 }}>{o.title}</span>
                    <span style={{ fontSize: 10, fontWeight: 800, color: MUTED }}>{o.calories} KCAL · ADD</span>
                  </button>
                ))}
              </div>
            )}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              <button onClick={() => onLogSlot(e.slot)} style={small}>LOG {e.slot.toUpperCase()}</button>
              <button onClick={() => onSkip(e.slot)} style={small}>I SKIPPED IT</button>
            </div>
          </div>
        );
      })}

      {skipped.map((m) => (
        <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: MUTED, border: "1px dashed #C9C4B4", padding: "6px 10px" }}>
          <span>Skipped {slotLabel(m.slot).toLowerCase()}</span>
          <button onClick={() => onUnskip(m.id)} style={{ background: "none", border: "none", fontFamily: font, fontSize: 11, fontWeight: 800, textDecoration: "underline", color: INK, cursor: "pointer", padding: "6px 0" }}>UNDO</button>
        </div>
      ))}

      {day.isEstimated && (
        <div style={{ fontSize: 11, color: MUTED, lineHeight: 1.45 }}>
          * Estimated. A meal is estimated only after its usual time has passed (dinner after 10 pm, or on any past day), and only from your own logs. With fewer than 3 logs of that meal, a typical amount for your goals is used.
        </div>
      )}
    </div>
  );
}
