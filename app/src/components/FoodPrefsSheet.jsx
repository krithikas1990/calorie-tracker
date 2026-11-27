import React, { useState } from "react";
import { Check, Lock, Plus, X } from "lucide-react";
import { INK, PAPER, MUTED, MACRO_COLORS } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { DIETS, ALLERGIES, DOESNT_SUIT, CUISINES, SPECIAL_DAYS, WEEKDAYS } from "../lib/prefs.js";

const font = "'Archivo', sans-serif";
const RED = MACRO_COLORS.protein;

function Chip({ label, on, onClick, tone = INK }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      style={{ minHeight: 40, padding: "0 12px", background: on ? tone : PAPER, color: on ? PAPER : INK, border: `2px solid ${on ? tone : INK}`, fontFamily: font, fontSize: 13, fontWeight: on ? 700 : 500, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}
    >
      {on && <Check size={14} />}
      {label}
    </button>
  );
}

function Section({ title, sub, children, tone }) {
  return (
    <div style={{ background: PAPER, border: `${tone ? 3 : 2}px solid ${tone || INK}`, padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: tone || INK }}>{title}</div>
        {sub && <div style={{ fontSize: 12, color: "#5E5A50", marginTop: 2, lineHeight: 1.4 }}>{sub}</div>}
      </div>
      {children}
    </div>
  );
}

// Multi-select chips with built-in options plus your own additions.
function ChipSet({ options, value, onChange, tone, addLabel = "+ Other" }) {
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const toggle = (x) => onChange(value.includes(x) ? value.filter((v) => v !== x) : [...value, x]);
  const custom = value.filter((v) => !options.includes(v));
  const add = () => {
    const t = text.trim();
    if (t && !value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t.slice(0, 40)]);
    setText("");
    setAdding(false);
  };
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {options.map((o) => <Chip key={o} label={o} on={value.includes(o)} tone={tone} onClick={() => toggle(o)} />)}
      {custom.map((c) => <Chip key={c} label={c} on tone={tone} onClick={() => toggle(c)} />)}
      {adding ? (
        <span style={{ display: "flex", gap: 6 }}>
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} aria-label="Add your own" style={{ width: 140, minHeight: 40, border: `2px solid ${INK}`, padding: "0 8px", fontFamily: font, fontSize: 13, boxSizing: "border-box" }} />
          <button onClick={add} aria-label="Add" style={{ width: 40, minHeight: 40, background: INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={16} /></button>
        </span>
      ) : (
        <button onClick={() => setAdding(true)} style={{ minHeight: 40, padding: "0 12px", background: "none", border: "2px dashed #6B665C", fontFamily: font, fontSize: 13, fontWeight: 700, color: INK, cursor: "pointer" }}>{addLabel}</button>
      )}
    </div>
  );
}

// Food preferences (mock P3): diet, special days, allergies, foods that
// don't suit you, foods you don't eat, the cuisine you eat most.
export function FoodPrefsSheet({ prefs, onSave, onClose }) {
  const [p, setP] = useState(prefs);
  const set = (k) => (v) => setP((x) => ({ ...x, [k]: v }));
  const toggleDay = (d) => setP((x) => ({ ...x, vegDays: x.vegDays.includes(d) ? x.vegDays.filter((y) => y !== d) : [...x.vegDays, d].sort() }));

  return (
    <BottomSheet title="Food preferences" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontSize: 12, color: MUTED, lineHeight: 1.45 }}>
          Used to name your dishes right, flag allergens in what you log, and keep the coach's ideas to food you actually eat.
        </div>

        <Section title="DIET" sub="Pick the one that fits most days.">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {DIETS.map((d) => (
              <button key={d.id} onClick={() => set("diet")(p.diet === d.id ? null : d.id)} aria-pressed={p.diet === d.id} style={{ height: 48, background: p.diet === d.id ? INK : PAPER, color: p.diet === d.id ? PAPER : INK, border: `2px solid ${INK}`, fontFamily: font, fontSize: 13, fontWeight: p.diet === d.id ? 800 : 600, cursor: "pointer" }}>
                {d.label}
              </button>
            ))}
          </div>
          <div style={{ borderTop: "1px dashed #C9C4B4", paddingTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>VEG-ONLY OR SPECIAL DAYS (OPTIONAL)</div>
              <div style={{ fontSize: 12, color: "#5E5A50", marginTop: 2 }}>Weekdays you eat only vegetarian, and fasts you keep.</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4 }}>
              {WEEKDAYS.map((w, i) => (
                <button key={w} onClick={() => toggleDay(i)} aria-pressed={p.vegDays.includes(i)} aria-label={`${w}, veg only`} style={{ height: 40, background: p.vegDays.includes(i) ? INK : PAPER, color: p.vegDays.includes(i) ? PAPER : INK, border: `2px solid ${INK}`, fontFamily: font, fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 0 }}>
                  {w.slice(0, 2)}
                </button>
              ))}
            </div>
            <ChipSet options={SPECIAL_DAYS} value={p.specialDays} onChange={set("specialDays")} addLabel="+ Add a day" />
          </div>
        </Section>

        <Section title="ALLERGIES" sub="We'll warn you when a logged meal or pack may contain these." tone={RED}>
          <ChipSet options={ALLERGIES} value={p.allergies} onChange={set("allergies")} tone={RED} />
        </Section>

        <Section title="DOESN'T SUIT ME" sub="Not an allergy, but you'd rather go easy on it. The coach keeps this in mind.">
          <ChipSet options={DOESNT_SUIT} value={p.doesntSuit} onChange={set("doesntSuit")} />
        </Section>

        <Section title="FOODS I DON'T EAT" sub="Never suggested, and checked twice if a photo seems to show them.">
          <ChipSet options={[]} value={p.avoid} onChange={set("avoid")} addLabel="+ Add a food" />
        </Section>

        <Section title="CUISINE I EAT MOST" sub="Helps read your plate: a white round is more likely idli than a dumpling.">
          <ChipSet options={CUISINES} value={p.cuisines} onChange={set("cuisines")} />
        </Section>

        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: MUTED }}>
          <Lock size={14} /> Saved only on this phone. Sent with each estimate or coach question, never stored on the server.
        </div>
        <button onClick={() => onSave({ ...p, set: true })} style={{ height: 54, background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 13, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>
          SAVE PREFERENCES
        </button>
      </div>
    </BottomSheet>
  );
}

// First-week card on the Today screen (mock P1).
// X hides it for good; Later hides it until the app is next opened.
export function PrefsNudge({ onSetUp, onDismiss, onLater }) {
  return (
    <div style={{ background: "#F4EBD3", border: `3px solid ${INK}`, padding: 14, marginBottom: 16, display: "flex", flexDirection: "column", gap: 10, fontFamily: font, color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: "#6B4E0C" }}>30 SECONDS · ONCE</div>
        <button onClick={onDismiss} aria-label="Dismiss" style={{ width: 32, height: 32, margin: "-8px -8px 0 0", background: "none", border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: INK }}><X size={16} /></button>
      </div>
      <div style={{ fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700, lineHeight: 1.2 }}>Tell us how you eat</div>
      <div style={{ fontSize: 12, lineHeight: 1.45, color: "#3D3A33" }}>Veg or non-veg, allergies, foods you skip. Your estimates and the coach's ideas get more accurate.</div>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={onSetUp} style={{ flex: 1, height: 44, background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>SET UP</button>
        <button onClick={onLater} style={{ height: 44, padding: "0 14px", background: "none", border: `2px solid ${INK}`, fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, color: INK, cursor: "pointer" }}>LATER</button>
      </div>
    </div>
  );
}
