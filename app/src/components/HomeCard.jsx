import React from "react";
import { Camera, Mic, Type, Plus, Leaf, Footprints, Droplet, Moon, Scale, Smile } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, MACRO_COLORS } from "../theme.js";
import { Ring } from "./ui.jsx";
import { scoreColor } from "../lib/dietscore.js";
import { slotLabel, slotPlural } from "../lib/estimate.js";
import { MOODS, minutesText, fastElapsedMin, isFever } from "../lib/health.js";

const font = "'Archivo', sans-serif";
const serif = "'Fraunces', serif";
const AMBER = "#C9971F";
const fmt = (n) => Math.round(n).toLocaleString("en-IN");

function Tile({ onClick, ring, icon, label, big, sub, corner }) {
  return (
    <div style={{ position: "relative", minWidth: 0 }}>
      <button onClick={onClick} style={{ width: "100%", height: "100%", background: PAPER, border: `2px solid ${INK}`, padding: "10px 4px 8px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, cursor: "pointer", fontFamily: font, color: INK, textAlign: "center" }}>
        {ring}
        <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>{icon}{label}</span>
        <span style={{ fontFamily: serif, fontSize: 16, fontWeight: 700, lineHeight: 1.1 }}>{big}</span>
        <span style={{ fontSize: 10, color: "#3D3A33", lineHeight: 1.3 }}>{sub}</span>
      </button>
      {corner}
    </div>
  );
}

function LogButton({ icon, label, onClick, dark }) {
  return (
    <button onClick={onClick} style={{ minHeight: 58, background: dark ? INK : PAPER, color: dark ? PAPER : INK, border: `2px solid ${INK}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, fontFamily: font, fontSize: 10, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
      {icon}{label}
    </button>
  );
}

// The one card on the home screen: the few numbers that matter, each
// opening its details, and the ways to log a meal.
export function HomeCard({ day, goals, score, activity, health, waterGoal, fast, on }) {
  const total = day.total.calories;
  const logged = day.logged.calories;
  const left = Math.round(goals.calories - total);
  const pctLogged = Math.min(100, (logged / goals.calories) * 100);
  const pctEst = Math.min(100 - pctLogged, ((total - logged) / goals.calories) * 100);
  const est = day.estimates;
  const sym = health.symptoms.length > 0 || isFever(health.temperature);

  return (
    <div style={{ background: PAPER, border: `3px solid ${INK}`, boxShadow: `4px 4px 0 ${AMBER}`, padding: 14, marginBottom: 16, display: "flex", flexDirection: "column", gap: 12, fontFamily: font, color: INK }}>
      <button onClick={on.calories} style={{ background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer", fontFamily: font, color: INK, display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <span>
          <span style={{ display: "block", fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>EATEN TODAY</span>
          <span style={{ display: "flex", alignItems: "flex-start" }}>
            <span style={{ fontFamily: serif, fontSize: 46, fontWeight: 700, lineHeight: 1 }}>{fmt(total)}</span>
            {day.isEstimated && <span style={{ fontFamily: serif, fontSize: 24, fontWeight: 700, color: AMBER }}>*</span>}
          </span>
          <span style={{ display: "block", fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
            KCAL OF {fmt(goals.calories)} · {left >= 0 ? `${fmt(left)} LEFT` : `${fmt(-left)} OVER`}
          </span>
        </span>
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, textDecoration: "underline", paddingBottom: 2 }}>MEALS ›</span>
      </button>

      <div style={{ height: 10, background: "#E8E4D8", display: "flex" }} aria-hidden="true">
        <div style={{ width: `${pctLogged}%`, background: INK, transition: "width 0.4s ease" }} />
        <div style={{ width: `${Math.max(0, pctEst)}%`, background: `repeating-linear-gradient(45deg, ${AMBER} 0 4px, #E9D9A8 4px 8px)` }} />
      </div>

      {day.isEstimated && (
        <div style={{ fontSize: 11, color: "#3D3A33", lineHeight: 1.45, marginTop: -4 }}>
          <b style={{ color: AMBER }}>*</b> Includes about <b>{est.map((e) => `${fmt(e.totals.calories)} kcal for ${e.slot}`).join(" and ")}</b>, {est.some((e) => e.basis === "history") ? "estimated from your usual meals" : "a typical amount for your goals"}. Not logged.
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        <Tile
          onClick={on.diet}
          ring={<Ring frac={score ? score.score / 10 : 0} color={scoreColor(score && score.score)}>{score ? `${score.score}/10` : "–"}</Ring>}
          icon={<Leaf size={13} color="#3F7D4E" />}
          label="DIET"
          big={score ? score.label : "–"}
          sub={score ? score.reason : "log a meal to see"}
        />
        <Tile
          onClick={on.activity}
          ring={<Ring frac={activity.minutes / 30} color={AMBER}>{activity.minutes ? `${activity.minutes}m` : "–"}</Ring>}
          icon={<Footprints size={13} color={AMBER} />}
          label="ACTIVE"
          big={activity.minutes ? `${activity.minutes} min` : "–"}
          sub={activity.minutes ? `${activity.what} · ${activity.burned} kcal burned` : "tap to add a workout"}
        />
        <Tile
          onClick={on.water}
          ring={<Ring frac={health.water / waterGoal} color="#4A7FA7">{`${health.water}/${waterGoal}`}</Ring>}
          icon={<Droplet size={13} color="#4A7FA7" />}
          label="WATER"
          big={`${health.water} glass${health.water === 1 ? "" : "es"}`}
          sub={health.water >= waterGoal ? "goal reached" : `${waterGoal - health.water} more to go`}
          corner={
            <button onClick={on.addGlass} aria-label="Add a glass of water" style={{ position: "absolute", right: 4, top: 4, width: 30, height: 30, background: INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <Plus size={16} />
            </button>
          }
        />
      </div>

      <button onClick={on.checkIn} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, background: "none", border: "none", borderTop: "1px solid #C9C4B4", padding: "8px 0 0", fontFamily: font, fontSize: 12, color: INK, cursor: "pointer" }}>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Moon size={14} />{health.sleep ? minutesText(health.sleep.minutes) : "–"}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Scale size={14} />{health.weight ? `${health.weight} kg` : "–"}</span>
        <span style={{ display: "flex", alignItems: "center", gap: 4 }}><Smile size={14} />{health.mood != null ? MOODS[health.mood] : "–"}</span>
        <span style={{ fontWeight: 800, fontSize: 11, letterSpacing: 1 }}>CHECK IN ›</span>
      </button>

      {fast ? (
        <button onClick={on.fast} style={{ background: INK, color: PAPER, border: "none", minHeight: 40, padding: "6px 12px", display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: font, cursor: "pointer", marginTop: -4 }}>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>FASTING · {fast.type.toUpperCase()}</span>
          <span style={{ fontFamily: serif, fontSize: 15, fontWeight: 700 }}>{minutesText(fastElapsedMin(fast))} ›</span>
        </button>
      ) : null}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: -6 }}>
        <button onClick={on.symptoms} style={linkStyle}>
          {sym && <span aria-hidden="true" style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: MACRO_COLORS.protein, marginRight: 5 }} />}
          {sym ? "Symptoms logged" : "Feeling unwell?"}
        </button>
        {!fast && <button onClick={on.fast} style={linkStyle}>Fasting today?</button>}
      </div>

      <div style={{ height: 2, background: INK }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
        <LogButton icon={<Camera size={22} />} label="PHOTO" onClick={on.photo} />
        <LogButton icon={<Mic size={22} />} label="SAY IT" onClick={on.say} />
        <LogButton icon={<Type size={22} />} label="TYPE IT" onClick={on.type} />
        <LogButton icon={<Plus size={22} />} label="MORE" onClick={on.more} dark />
      </div>
    </div>
  );
}

const linkStyle = { background: "none", border: "none", padding: "6px 0", fontFamily: font, fontSize: 12, fontWeight: 700, textDecoration: "underline", color: INK, cursor: "pointer", display: "flex", alignItems: "center" };

// "Had your usual dinner?": one tap to log a meal you often have, or say you skipped it.
export function UsualBox({ slot, missing, options, onAdd, onSkip, onLog }) {
  if (!slot || (!options.length && !missing)) return null;
  return (
    <div style={{ background: HIGHLIGHT, border: `2px solid ${INK}`, padding: 10, marginBottom: 12, display: "flex", flexDirection: "column", gap: 8, fontFamily: font, color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <div style={{ fontFamily: serif, fontSize: 17, fontWeight: 700 }}>{missing ? `Had your usual ${slot}?` : `Having your usual ${slot}?`}</div>
        {missing && <button onClick={() => onSkip(slot)} style={{ ...linkStyle, padding: "4px 0", fontSize: 11 }}>Skipped it</button>}
      </div>
      {options.length > 0 ? (
        <div style={{ display: "flex", gap: 6 }}>
          {options.map((r) => (
            <button key={r.key} onClick={() => onAdd(r, slot)} style={{ flex: 1, minWidth: 0, minHeight: 52, background: PAPER, border: `2px solid ${INK}`, padding: "6px 8px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", textAlign: "left", cursor: "pointer", fontFamily: font, color: INK }}>
              <span style={{ fontSize: 12, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{r.title}</span>
              <span style={{ fontSize: 10, fontWeight: 800, color: MUTED }}>{r.calories} KCAL · TAP TO ADD</span>
            </button>
          ))}
        </div>
      ) : (
        <button onClick={() => onLog(slot)} style={{ minHeight: 44, background: PAPER, border: `2px solid ${INK}`, fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, color: INK, cursor: "pointer" }}>LOG {slot.toUpperCase()}</button>
      )}
      {missing && options.length > 0 && <div style={{ fontSize: 11, color: MUTED }}>One tap replaces the estimate with what you really had.</div>}
    </div>
  );
}

// "14 meals weren't logged in the last 30 days (11 were dinners)."
export function MissedNote({ missed }) {
  if (!missed || missed.total < 3) return null;
  const top = Object.entries(missed.bySlot).sort((a, b) => b[1] - a[1])[0];
  const days = Math.min(30, missed.days);
  return (
    <div style={{ fontFamily: font, fontSize: 11, lineHeight: 1.45, color: "#3D3A33", borderLeft: `4px solid ${AMBER}`, padding: "6px 10px", background: PAPER, marginBottom: 12 }}>
      In the last {days} day{days === 1 ? "" : "s"}, <b>{missed.total} meal{missed.total === 1 ? "" : "s"} weren't logged</b>
      {top && top[1] > missed.total / 2 ? ` (${top[1]} were ${slotPlural(top[0])})` : ""}. The more you log, the closer these numbers get to what you really ate.
    </div>
  );
}

export { slotLabel };
