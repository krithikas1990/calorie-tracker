import React, { useState, useEffect } from "react";
import { Minus, Plus, Mic, Loader2 } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, MACRO_COLORS } from "../theme.js";
import { BottomSheet } from "./BottomSheet.jsx";
import { listenOnce } from "../lib/speech.js";
import {
  MOODS, SLEEP_QUALITY, SYMPTOMS, SEVERITY, WHEN, FASTS, whenText,
  minutesText, cToF, fToC, isFever, fastElapsedMin,
} from "../lib/health.js";

const font = "'Archivo', sans-serif";
const RED = MACRO_COLORS.protein;
const lab = { fontSize: 11, fontWeight: 800, letterSpacing: 1, color: MUTED };
const section = { display: "flex", flexDirection: "column", gap: 8, borderTop: "1px dashed #C9C4B4", paddingTop: 12 };
const primary = { height: 54, background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 13, fontWeight: 800, letterSpacing: 1, cursor: "pointer" };

function Chip({ label, on, onClick, small }) {
  return (
    <button onClick={onClick} aria-pressed={on} style={{ minHeight: small ? 36 : 40, padding: "0 10px", background: on ? INK : PAPER, color: on ? PAPER : INK, border: `2px solid ${INK}`, fontFamily: font, fontSize: 13, fontWeight: on ? 800 : 500, cursor: "pointer" }}>
      {label}
    </button>
  );
}

function Stepper({ text, label, onMinus, onPlus }) {
  const b = { width: 44, height: 44, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, color: INK };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <button onClick={onMinus} aria-label={`Less ${label}`} style={b}><Minus size={18} /></button>
      <div style={{ flex: 1, height: 44, border: `2px solid ${INK}`, background: PAPER, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700 }}>{text}</div>
      <button onClick={onPlus} aria-label={`More ${label}`} style={b}><Plus size={18} /></button>
    </div>
  );
}

const round1 = (n) => Math.round(n * 10) / 10;

// − / + for small nudges, and the number itself can be typed straight in.
function NumberStepper({ value, unit, label, step = 0.1, min, max, onChange }) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => { if (!focused) setDraft(String(value)); }, [value, focused]);
  const clamp = (n) => round1(Math.min(max, Math.max(min, n)));
  const typed = (text) => {
    setDraft(text);
    const n = Number(text.replace(",", "."));
    if (text.trim() !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(round1(n));
  };
  const b = { width: 44, height: 44, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, color: INK, flexShrink: 0 };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <button onClick={() => onChange(clamp(value - step))} aria-label={`Less ${label}`} style={b}><Minus size={18} /></button>
      <label style={{ flex: 1, height: 44, border: `2px solid ${INK}`, background: PAPER, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700 }}>
        <input
          type="text"
          inputMode="decimal"
          value={draft}
          aria-label={`${label} in ${unit}, type to change`}
          onFocus={(e) => { setFocused(true); e.target.select(); }}
          onBlur={() => { setFocused(false); setDraft(String(value)); }}
          onChange={(e) => typed(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.target.blur()}
          style={{ width: `${Math.max(3, draft.length) + 1}ch`, border: "none", borderBottom: `2px dotted ${MUTED}`, background: "transparent", textAlign: "center", fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700, color: INK, padding: 0, outline: "none" }}
        />
        <span>{unit}</span>
      </label>
      <button onClick={() => onChange(clamp(value + step))} aria-label={`More ${label}`} style={b}><Plus size={18} /></button>
    </div>
  );
}

// ---------- H2: morning check-in (sleep, weight, mood), each optional ----------
export function CheckInSheet({ rec, lastWeight, sleepSync, onConnectSleep, onSave, onSymptoms, onClose }) {
  const [sleepMin, setSleepMin] = useState(rec.sleep ? rec.sleep.minutes : 420);
  const [quality, setQuality] = useState(rec.sleep ? rec.sleep.quality : null);
  const [sleepSet, setSleepSet] = useState(Boolean(rec.sleep));
  const [sleepEdited, setSleepEdited] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const synced = rec.sleep && rec.sleep.source && rec.sleep.source !== "manual";
  // A sleep time that arrives from Health Connect while this is open
  useEffect(() => {
    if (rec.sleep && !sleepEdited) { setSleepMin(rec.sleep.minutes); setSleepSet(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec.sleep && rec.sleep.minutes]);
  const [weight, setWeight] = useState(rec.weight || (lastWeight ? lastWeight.kg : null));
  const [weightSet, setWeightSet] = useState(Boolean(rec.weight));
  const [weightText, setWeightText] = useState("");
  const [mood, setMood] = useState(rec.mood);

  const changeSleep = (d) => { setSleepSet(true); setSleepEdited(true); setSleepMin((m) => Math.max(0, Math.min(16 * 60, m + d))); };

  const save = () => {
    const patch = { checkedInAt: Date.now() };
    if (sleepSet || quality != null) {
      // An edited time is yours and won't be replaced by the next sync.
      const keep = synced && !sleepEdited ? { source: rec.sleep.source, start: rec.sleep.start, end: rec.sleep.end } : { source: "manual" };
      patch.sleep = { minutes: sleepMin, quality, ...keep };
    }
    if (weightSet && weight) patch.weight = weight;
    if (mood != null) patch.mood = mood;
    onSave(patch);
  };

  return (
    <BottomSheet title="Good morning" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ fontSize: 12, color: MUTED, marginTop: -8 }}>Three quick ones. Skip any.</div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={lab}>HOW DID YOU SLEEP?</div>
            {synced && !sleepEdited && (
              <span style={{ fontSize: 11, color: MUTED }}>
                From {rec.sleep.source}
                {rec.sleep.start ? ` · ${new Date(rec.sleep.start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}–${new Date(rec.sleep.end).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}
              </span>
            )}
            {sleepEdited && synced && <span style={{ fontSize: 11, color: MUTED }}>Edited by you</span>}
          </div>
          <Stepper text={minutesText(sleepMin)} label="sleep" onMinus={() => changeSleep(-15)} onPlus={() => changeSleep(15)} />
          {!sleepSync && onConnectSleep && (
            <button
              onClick={async () => { setConnecting(true); await onConnectSleep(); setConnecting(false); }}
              disabled={connecting}
              style={{ textAlign: "left", padding: "8px 10px", background: HIGHLIGHT, border: `2px dashed ${INK}`, fontFamily: font, fontSize: 12, color: INK, cursor: "pointer" }}
            >
              <b>{connecting ? "Connecting…" : "Get sleep from Health Connect"}</b>
              <span style={{ display: "block", fontSize: 11, color: "#3D3A33", marginTop: 2 }}>From Samsung Health, Fitbit, Google Fit or your watch. You can still edit it here.</span>
            </button>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
            {SLEEP_QUALITY.map((q, i) => <Chip key={q} label={q} on={quality === i} onClick={() => { setQuality(quality === i ? null : i); setSleepSet(true); }} />)}
          </div>
        </div>

        <div style={section}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={lab}>WEIGHT</div>
            {lastWeight && <span style={{ fontSize: 11, color: MUTED }}>Last: {lastWeight.kg} kg, {lastWeight.date.toLocaleDateString([], { weekday: "short" })}</span>}
          </div>
          {weight ? (
            <NumberStepper value={weight} unit="kg" label="weight" min={20} max={300} onChange={(v) => { setWeightSet(true); setWeight(v); }} />
          ) : (
            <div style={{ display: "flex", gap: 8 }}>
              <input type="number" inputMode="decimal" value={weightText} onChange={(e) => setWeightText(e.target.value)} placeholder="e.g. 62.4" aria-label="Weight in kg" style={{ flex: 1, height: 44, border: `2px solid ${INK}`, padding: "0 10px", fontFamily: font, fontSize: 16, fontWeight: 700, boxSizing: "border-box", background: PAPER, color: INK }} />
              <button onClick={() => { const v = round1(Number(weightText)); if (v >= 20 && v <= 300) { setWeight(v); setWeightSet(true); } }} style={{ height: 44, padding: "0 14px", background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 12, fontWeight: 800, cursor: "pointer" }}>SET KG</button>
            </div>
          )}
          <div style={{ fontSize: 11, color: MUTED }}>{weightSet ? "Will be saved for today." : "Not saved unless you change it."} Tap the number to type it. Same time, before breakfast, once or twice a week is plenty.</div>
        </div>

        <div style={section}>
          <div style={lab}>HOW ARE YOU FEELING?</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
            {MOODS.map((m, i) => {
              const on = mood === i;
              return (
                <button key={m} onClick={() => setMood(on ? null : i)} aria-pressed={on} style={{ height: 56, background: on ? INK : PAPER, color: on ? PAPER : INK, border: `2px solid ${INK}`, fontFamily: font, fontSize: 12, fontWeight: on ? 800 : 600, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, cursor: "pointer", padding: 0 }}>
                  <span aria-hidden="true" style={{ display: "flex", gap: 2, alignItems: "flex-end" }}>
                    {[0, 1, 2, 3, 4].map((j) => <span key={j} style={{ width: 5, height: 6 + 3 * j, background: on ? PAPER : INK, opacity: j <= i ? 1 : 0.2 }} />)}
                  </span>
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        <button onClick={save} style={primary}>SAVE</button>
        <button onClick={onSymptoms} style={{ background: "none", border: "none", fontFamily: font, fontSize: 12, fontWeight: 700, textDecoration: "underline", color: INK, cursor: "pointer" }}>Something bothering you? Add a symptom</button>
      </div>
    </BottomSheet>
  );
}

// ---------- H3: symptoms, temperature and a note ----------
export function SymptomsSheet({ rec, tempUnit, onSave, onUnit, onClose }) {
  const [picked, setPicked] = useState(() => Object.fromEntries(rec.symptoms.map((s) => [s.name, s])));
  const [custom, setCustom] = useState(() => rec.symptoms.map((s) => s.name).filter((n) => !SYMPTOMS.includes(n)));
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [unit, setUnit] = useState(rec.temperature ? rec.temperature.unit : tempUnit);
  const [temp, setTemp] = useState(rec.temperature ? rec.temperature.value : null);
  const [note, setNote] = useState(""); // a new note each time; earlier ones are listed below
  const [notes, setNotes] = useState(rec.notes || []);
  const [listening, setListening] = useState(false);

  const toggle = (name) => setPicked((p) => {
    const next = { ...p };
    if (next[name]) delete next[name];
    else next[name] = { name, severity: "Mild", when: [WHEN[Math.min(3, Math.floor(Math.max(0, new Date().getHours() - 6) / 5))]] };
    return next;
  });
  const setField = (name, k, v) => setPicked((p) => ({ ...p, [name]: { ...p[name], [k]: v } }));
  const toggleWhen = (name, w) => setPicked((p) => {
    const cur = p[name].when || [];
    return { ...p, [name]: { ...p[name], when: cur.includes(w) ? cur.filter((x) => x !== w) : [...cur, w] } };
  });
  const addCustom = () => {
    const n = newName.trim().slice(0, 30);
    if (n && !SYMPTOMS.includes(n) && !custom.includes(n)) { setCustom((c) => [...c, n]); toggle(n); }
    setNewName("");
    setAdding(false);
  };
  const switchUnit = (u) => {
    if (u === unit) return;
    if (temp != null) setTemp(u === "C" ? fToC(temp) : cToF(temp));
    setUnit(u);
    onUnit(u);
  };
  const speak = async () => {
    setListening(true);
    try {
      const said = (await listenOnce()).trim();
      if (said) setNote((n) => (n.trim() ? `${n.trim()}. ${said}` : said));
    } catch (e) { /* typing still works */ } finally { setListening(false); }
  };

  const temperature = temp != null ? { value: temp, unit } : null;
  const fever = isFever(temperature);
  const names = [...SYMPTOMS, ...custom];

  return (
    <BottomSheet title="How's your body today?" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: -8 }}>
          <div style={{ fontSize: 12, color: MUTED }}>Tap what you feel. It's a log, not a diagnosis.</div>
          {Object.keys(picked).length > 0 && (
            <button onClick={() => setPicked({})} style={{ flexShrink: 0, minHeight: 36, padding: "0 10px", background: PAPER, border: `2px solid ${INK}`, fontFamily: font, fontSize: 11, fontWeight: 800, letterSpacing: 1, color: INK, cursor: "pointer" }}>
              CLEAR ALL ({Object.keys(picked).length})
            </button>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {names.map((n) => <Chip key={n} label={n} on={Boolean(picked[n])} onClick={() => toggle(n)} />)}
          {adding ? (
            <span style={{ display: "flex", gap: 6 }}>
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addCustom()} aria-label="Other symptom" style={{ width: 130, minHeight: 40, border: `2px solid ${INK}`, padding: "0 8px", fontFamily: font, fontSize: 13, boxSizing: "border-box" }} />
              <button onClick={addCustom} aria-label="Add" style={{ width: 40, minHeight: 40, background: INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center" }}><Plus size={16} /></button>
            </span>
          ) : (
            <button onClick={() => setAdding(true)} style={{ minHeight: 40, padding: "0 12px", background: "none", border: "2px dashed #6B665C", fontFamily: font, fontSize: 13, fontWeight: 700, color: INK, cursor: "pointer" }}>+ Other</button>
          )}
        </div>

        {Object.values(picked).map((s) => (
          <div key={s.name} style={{ border: `2px solid ${INK}`, background: HIGHLIGHT, padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 800 }}>{s.name}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
              {SEVERITY.map((v) => <Chip key={v} small label={v} on={s.severity === v} onClick={() => setField(s.name, "severity", v)} />)}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
              {WHEN.map((v) => <Chip key={v} small label={v} on={(s.when || []).includes(v)} onClick={() => toggleWhen(s.name, v)} />)}
            </div>
            <div style={{ fontSize: 11, color: MUTED }}>When: pick all that apply ({whenText(s.when)}).</div>
          </div>
        ))}

        <div style={section}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={lab}>TEMPERATURE (IF UNWELL)</div>
            <div style={{ display: "flex", border: `2px solid ${INK}` }}>
              {["F", "C"].map((u) => <button key={u} onClick={() => switchUnit(u)} aria-pressed={unit === u} style={{ width: 40, height: 32, background: unit === u ? INK : PAPER, color: unit === u ? PAPER : INK, border: "none", fontFamily: font, fontSize: 12, fontWeight: 800, cursor: "pointer" }}>°{u}</button>)}
            </div>
          </div>
          {temp == null ? (
            <button onClick={() => setTemp(unit === "C" ? 37.0 : 98.6)} style={{ height: 44, background: PAPER, border: `2px dashed ${INK}`, fontFamily: font, fontSize: 12, fontWeight: 800, color: INK, cursor: "pointer" }}>+ ADD TEMPERATURE</button>
          ) : (
            <>
              <NumberStepper value={temp} unit={`°${unit}`} label="temperature" min={unit === "C" ? 32 : 90} max={unit === "C" ? 43 : 110} onChange={setTemp} />
              <div style={{ fontSize: 11, color: MUTED }}>Tap the number to type it, or use − / + for small changes.</div>
              <button onClick={() => setTemp(null)} style={{ alignSelf: "flex-start", background: "none", border: "none", padding: 0, fontFamily: font, fontSize: 11, textDecoration: "underline", color: MUTED, cursor: "pointer" }}>Remove temperature</button>
            </>
          )}
          <div style={{ fontSize: 11, color: fever ? RED : MUTED, fontWeight: fever ? 700 : 400, lineHeight: 1.4 }}>
            {fever
              ? "That's a fever. Rest and drink fluids. If it lasts more than 2 to 3 days, is very high, or you feel worse, see a doctor."
              : `Normal is about ${unit === "C" ? "36.1–37.2 °C" : "97–99 °F"}.`}
          </div>
        </div>

        <div style={section}>
          <div style={lab}>ADD A NOTE (OPTIONAL)</div>
          <div style={{ display: "flex", gap: 8 }}>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="e.g. started after the rajma at lunch" aria-label="Note" style={{ flex: 1, border: `2px solid ${INK}`, padding: 8, fontFamily: font, fontSize: 14, background: PAPER, color: INK, resize: "vertical" }} />
            <button onClick={speak} disabled={listening} aria-label="Say it" style={{ width: 48, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: INK }}>
              {listening ? <Loader2 size={18} className="spin" /> : <Mic size={18} />}
            </button>
          </div>
          {notes.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>EARLIER TODAY ({notes.length})</div>
              {notes.map((n, i) => (
                <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", background: PAPER, border: `1px solid ${INK}`, padding: "6px 8px", fontSize: 13 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: MUTED, flexShrink: 0, paddingTop: 1 }}>{n.at ? new Date(n.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "earlier"}</span>
                  <span style={{ flex: 1 }}>{n.text}</span>
                  <button onClick={() => setNotes((list) => list.filter((_, k) => k !== i))} aria-label="Remove this note" style={{ background: "none", border: "none", padding: "0 4px", fontSize: 16, lineHeight: 1, color: MUTED, cursor: "pointer" }}>×</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ fontSize: 11, color: MUTED, lineHeight: 1.45 }}>After about two weeks of logs, Insights can show which foods often came before a symptom: things that moved together, not causes.</div>
        <button onClick={() => onSave({ symptoms: Object.values(picked), temperature, notes: note.trim() ? [...notes, { text: note.trim().slice(0, 500), at: Date.now() }] : notes })} style={primary}>SAVE</button>
      </div>
    </BottomSheet>
  );
}

// ---------- H4: water (every day) ----------
export function WaterSheet({ rec, settings, onWater, onSettings, onClose }) {
  const goal = settings.waterGoal;
  const cups = Math.max(goal, rec.water);
  const times = rec.waterTimes || [];
  const left = goal - rec.water;
  const tapGlass = (i) => onWater(i < rec.water ? i : i + 1);
  const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <BottomSheet title="Water" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontFamily: "'Fraunces', serif", fontSize: 20, fontWeight: 700 }}>Today</div>
            <div style={{ fontSize: 13 }}><b style={{ fontFamily: "'Fraunces', serif", fontSize: 20 }}>{rec.water}</b> of {goal} glasses</div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6 }}>
            {Array.from({ length: cups }, (_, i) => {
              const full = i < rec.water;
              return (
                <button key={i} onClick={() => tapGlass(i)} aria-label={`Glass ${i + 1}, ${full ? "drunk" : "not yet"}`} aria-pressed={full} style={{ height: 60, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "flex-end", justifyContent: "center", padding: 6, cursor: "pointer" }}>
                  <span aria-hidden="true" style={{ width: 24, height: 38, border: `2px solid ${INK}`, borderTop: "none", boxSizing: "border-box", display: "flex", alignItems: "flex-end" }}>
                    <span style={{ width: "100%", height: full ? "80%" : 0, background: "#4A7FA7" }} />
                  </span>
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 11, color: MUTED }}>Tap a glass to fill or empty it. 1 glass = {settings.glassMl} ml. Buttermilk, coconut water and tea count too.</div>
          {times.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", fontSize: 12 }}>
              {times.map((t, i) => <span key={i} style={{ padding: "4px 8px", background: "#E8EEF3", border: "1px solid #4A7FA7" }}>{clock(t)}</span>)}
            </div>
          )}
          <div style={{ fontSize: 12, color: "#3D3A33", fontWeight: 700 }}>{left > 0 ? `${left} more to reach your goal.` : "Goal reached for today."}</div>
        </div>

        <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1, color: MUTED }}>SETTINGS</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
            <span>Glass size</span>
            <span style={{ display: "flex", gap: 6 }}>{[200, 250, 300].map((ml) => <Chip key={ml} small label={`${ml} ml`} on={settings.glassMl === ml} onClick={() => onSettings({ glassMl: ml })} />)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
            <span>Daily goal</span>
            <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button onClick={() => onSettings({ waterGoal: Math.max(4, goal - 1) })} aria-label="Fewer glasses" style={{ width: 36, height: 36, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Minus size={14} /></button>
              <b>{goal} glasses</b>
              <button onClick={() => onSettings({ waterGoal: Math.min(16, goal + 1) })} aria-label="More glasses" style={{ width: 36, height: 36, background: PAPER, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Plus size={14} /></button>
            </span>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

// ---------- H4b: fasting (occasional, kept separate) ----------
export function FastSheet({ rec, settings, specialDays = [], onStartFast, onEndFast, onEditStart, onClose }) {
  const [, tick] = useState(0);
  const [editing, setEditing] = useState(false);
  const [customFast, setCustomFast] = useState("");
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const fast = settings.activeFast;
  const fastTypes = [...FASTS].sort((a, b) => Number(specialDays.some((d) => d.startsWith(b))) - Number(specialDays.some((d) => d.startsWith(a))));

  const editStart = (value) => {
    const [h, m] = value.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1); // a time later than now means last night
    onEditStart(d.getTime());
    setEditing(false);
  };

  return (
    <BottomSheet title="Fasting" onClose={onClose}>
      <div style={{ fontFamily: font, color: INK, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ background: HIGHLIGHT, border: `3px solid ${INK}`, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          {fast ? (
            <>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: "#6B4E0C" }}>{fast.type.toUpperCase()}</div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontFamily: "'Fraunces', serif", fontSize: 36, fontWeight: 700, lineHeight: 1 }}>{minutesText(fastElapsedMin(fast))}</span>
                <span style={{ fontSize: 12 }}>since {new Date(fast.startedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
              </div>
              <div style={{ fontSize: 12, color: "#3D3A33" }}>Fruit, sabudana or other fasting food you log still counts as part of the fast.</div>
              {editing ? (
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700 }}>
                  Started at
                  <input type="time" defaultValue={new Date(fast.startedAt).toTimeString().slice(0, 5)} onChange={(e) => e.target.value && editStart(e.target.value)} style={{ height: 40, border: `2px solid ${INK}`, padding: "0 8px", fontFamily: font, fontSize: 14 }} />
                </label>
              ) : null}
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={onEndFast} style={{ flex: 1, height: 48, background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 12, fontWeight: 800, letterSpacing: 1, cursor: "pointer" }}>END FAST</button>
                <button onClick={() => setEditing((e) => !e)} style={{ height: 48, padding: "0 14px", background: "none", border: `2px solid ${INK}`, fontFamily: font, fontSize: 12, fontWeight: 800, color: INK, cursor: "pointer" }}>{editing ? "DONE" : "EDIT START"}</button>
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 12, color: "#3D3A33" }}>Start a fast to time it. It starts now; you can change the start time after.</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {fastTypes.map((t) => <Chip key={t} label={t} on={false} onClick={() => onStartFast(t)} />)}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <input value={customFast} onChange={(e) => setCustomFast(e.target.value)} placeholder="Or name your own" aria-label="Fast name" style={{ flex: 1, height: 40, border: `2px solid ${INK}`, padding: "0 8px", fontFamily: font, fontSize: 13, boxSizing: "border-box", background: PAPER }} />
                <button onClick={() => customFast.trim() && onStartFast(customFast.trim().slice(0, 30))} disabled={!customFast.trim()} style={{ height: 40, padding: "0 12px", background: INK, color: PAPER, border: "none", fontFamily: font, fontSize: 12, fontWeight: 800, opacity: customFast.trim() ? 1 : 0.5 }}>START</button>
              </div>
            </>
          )}
          {rec.fasts.length > 0 && (
            <div style={{ fontSize: 11, color: MUTED }}>Ended today: {rec.fasts.map((f) => `${f.type} (${minutesText(Math.round((f.endedAt - f.startedAt) / 60000))})`).join(", ")}</div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
