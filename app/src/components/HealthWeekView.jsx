import React, { useEffect, useState } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { INK, PAPER, MUTED, MACRO_COLORS } from "../theme.js";
import { loadHealthDays, MOODS, minutesText, isFever, whenText } from "../lib/health.js";

const font = "'Archivo', sans-serif";
const WATER = "#4A7FA7";
const dayLetter = (d) => d.toLocaleDateString([], { weekday: "narrow" });

function Card({ title, sub, children }) {
  return (
    <div style={{ background: PAPER, border: `2px solid ${INK}`, padding: 12, marginBottom: 12, fontFamily: font, color: INK }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>{title}</div>
        <div style={{ fontSize: 11, color: MUTED }}>{sub}</div>
      </div>
      {children}
    </div>
  );
}

function DayStrip({ days, render }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, textAlign: "center" }}>
      {days.map((d) => (
        <div key={d.day} style={{ display: "flex", flexDirection: "column", gap: 3, alignItems: "stretch" }}>
          {render(d)}
          <span style={{ fontSize: 10, fontWeight: 700, color: MUTED }}>{dayLetter(d.date)}</span>
        </div>
      ))}
    </div>
  );
}

const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

// Insights › Health (mock H5): the last 7 days of check-ins.
export function HealthWeekView({ refreshKey, waterGoal }) {
  const [days, setDays] = useState(null);
  useEffect(() => {
    loadHealthDays(7).then(setDays).catch(() => setDays([]));
  }, [refreshKey]);

  if (!days) return <div style={{ fontFamily: font, fontSize: 13, color: MUTED, padding: 20 }}>Loading…</div>;

  const weights = days.filter((d) => d.weight);
  const sleeps = days.filter((d) => d.sleep);
  const waters = days.filter((d) => d.water > 0);
  const moods = days.filter((d) => d.mood != null);
  const symptomNames = [...new Set(days.flatMap((d) => d.symptoms.map((s) => s.name)))];
  const feverDays = days.filter((d) => isFever(d.temperature)).length;
  const noteDays = days.filter((d) => d.notes && d.notes.length).reverse(); // newest day first
  const nothing = !weights.length && !sleeps.length && !waters.length && !moods.length && !symptomNames.length && !noteDays.length;

  if (nothing) {
    return (
      <div style={{ border: "2px dashed #C9C4B4", padding: "24px 16px", textAlign: "center", fontFamily: font, fontSize: 13, color: MUTED, lineHeight: 1.45 }}>
        No check-ins this week yet. Use <b style={{ color: INK }}>How are you today?</b> on the Today tab, and your week shows up here.
      </div>
    );
  }

  const chartDays = days.map((d) => ({ label: dayLetter(d.date), weight: d.weight || null, sleep: d.sleep ? Math.round((d.sleep.minutes / 60) * 10) / 10 : 0, water: d.water || 0 }));

  return (
    <div>
      {weights.length > 0 && (
        <Card title="WEIGHT" sub={weights.length > 1 ? `${weights[0].weight} → ${weights[weights.length - 1].weight} kg` : `${weights[0].weight} kg`}>
          <ResponsiveContainer width="100%" height={110}>
            <LineChart data={chartDays} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis domain={["dataMin - 0.5", "dataMax + 0.5"]} tick={{ fontSize: 10, fill: MUTED }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => [`${v} kg`, "Weight"]} />
              <Line type="monotone" dataKey="weight" stroke={INK} strokeWidth={2} dot={{ r: 3, fill: INK }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}

      {sleeps.length > 0 && (
        <Card title="SLEEP" sub={`avg ${minutesText(Math.round(avg(sleeps.map((d) => d.sleep.minutes))))}`}>
          <ResponsiveContainer width="100%" height={100}>
            <BarChart data={chartDays} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: MUTED }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => [`${v} h`, "Sleep"]} />
              <Bar dataKey="sleep" fill={INK} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}

      {waters.length > 0 && (
        <Card title="WATER" sub={`avg ${Math.round(avg(waters.map((d) => d.water)) * 10) / 10} of ${waterGoal} glasses`}>
          <ResponsiveContainer width="100%" height={100}>
            <BarChart data={chartDays} margin={{ top: 6, right: 8, left: -24, bottom: 0 }}>
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: MUTED }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: MUTED }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v) => [`${v} glasses`, "Water"]} />
              <Bar dataKey="water" fill={WATER} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}

      {moods.length > 0 && (
        <Card title="MOOD" sub={`mostly ${MOODS[Math.round(avg(moods.map((d) => d.mood)))].toLowerCase()}`}>
          <DayStrip
            days={days}
            render={(d) => (
              <span style={{ padding: "6px 0", fontSize: 10, fontWeight: 700, background: d.mood == null ? "#F2EFE6" : d.mood >= 3 ? INK : d.mood === 2 ? "#E3D6B8" : "#F0D9DC", color: d.mood != null && d.mood >= 3 ? PAPER : INK }}>
                {d.mood == null ? "–" : MOODS[d.mood]}
              </span>
            )}
          />
        </Card>
      )}

      {symptomNames.map((name) => {
        const count = days.filter((d) => d.symptoms.some((s) => s.name === name)).length;
        return (
          <Card key={name} title={name.toUpperCase()} sub={`${count} day${count > 1 ? "s" : ""}`}>
            <DayStrip
              days={days}
              render={(d) => {
                const s = d.symptoms.find((x) => x.name === name);
                return <span title={s ? `${s.severity}, ${whenText(s.when)}` : "none"} style={{ height: 22, background: s ? MACRO_COLORS.protein : "#E8E4D8", opacity: s ? (s.severity === "Mild" ? 0.55 : s.severity === "Moderate" ? 0.8 : 1) : 1 }} />;
              }}
            />
          </Card>
        );
      })}
      {noteDays.length > 0 && (
        <Card title="NOTES" sub={`${noteDays.reduce((n, d) => n + d.notes.length, 0)} this week`}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontFamily: font }}>
            {noteDays.map((d) => (
              <div key={d.day} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: MUTED }}>{d.date.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }).toUpperCase()}</div>
                {d.notes.map((n, i) => (
                  <div key={i} style={{ fontSize: 13, lineHeight: 1.4 }}>
                    {n.at && <span style={{ fontSize: 11, fontWeight: 700, color: MUTED }}>{new Date(n.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · </span>}
                    {n.text}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
      )}
      {feverDays > 0 && (
        <div style={{ fontFamily: font, fontSize: 12, color: MACRO_COLORS.protein, fontWeight: 700, marginBottom: 12 }}>
          Fever on {feverDays} day{feverDays > 1 ? "s" : ""} this week.
        </div>
      )}
      <div style={{ fontFamily: font, fontSize: 11, color: MUTED, lineHeight: 1.45 }}>Saved only on this phone. The coach sees today's check-in when you ask it something.</div>
    </div>
  );
}
