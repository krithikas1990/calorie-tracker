import React from "react";
import { Lightbulb } from "lucide-react";
import { INK, PAPER, MUTED, HIGHLIGHT, HIGHLIGHT_TEXT, MACRO_COLORS } from "../theme.js";

const font = "'Archivo', sans-serif";

// Colour plus a word, so the status never depends on colour alone.
const STATUS = {
  good: { color: "#4F5C25", word: "ON TRACK" },
  low: { color: MACRO_COLORS.protein, word: "LOW" },
  high: { color: "#A86F0F", word: "HIGH" },
  neutral: { color: MUTED, word: "" },
};

function Stat({ s }) {
  const st = STATUS[s.status] || STATUS.neutral;
  return (
    <div style={{ background: PAPER, border: `2px solid ${INK}`, borderTop: `5px solid ${st.color}`, padding: "8px 10px", minWidth: 0 }}>
      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 0.5, color: MUTED, textTransform: "uppercase", lineHeight: 1.3 }}>{s.label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginTop: 2, flexWrap: "wrap" }}>
        <span style={{ fontFamily: "'Fraunces', serif", fontSize: 22, fontWeight: 700, color: INK, lineHeight: 1.1 }}>{s.value}</span>
        {s.target && <span style={{ fontSize: 11, color: MUTED }}>of {s.target}</span>}
      </div>
      {st.word && <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: st.color, marginTop: 2 }}>{st.word}</div>}
    </div>
  );
}

// The coach's answer as a card: headline, numbers, a few points, one tip,
// and follow-up questions to tap.
export function CoachReply({ reply, onAsk, showFollowUps }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, fontFamily: font, color: INK }}>
      <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.35 }}>{reply.headline}</div>

      {reply.stats.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
          {reply.stats.map((s, i) => <Stat key={i} s={s} />)}
        </div>
      )}

      {reply.points.length > 0 && (
        <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 }}>
          {reply.points.map((p, i) => (
            <li key={i} style={{ display: "flex", gap: 8, fontSize: 13, lineHeight: 1.4 }}>
              <span aria-hidden="true" style={{ width: 6, height: 6, background: INK, flexShrink: 0, marginTop: 6 }} />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      )}

      {reply.tip && (
        <div style={{ background: HIGHLIGHT, border: `2px solid ${INK}`, padding: "8px 10px", display: "flex", gap: 8, alignItems: "flex-start" }}>
          <Lightbulb size={16} color={HIGHLIGHT_TEXT} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1, color: HIGHLIGHT_TEXT }}>TRY THIS</div>
            <div style={{ fontSize: 13, lineHeight: 1.4, marginTop: 2 }}>{reply.tip}</div>
          </div>
        </div>
      )}

      {showFollowUps && reply.follow_ups.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {reply.follow_ups.map((q) => (
            <button key={q} onClick={() => onAsk(q)} style={{ minHeight: 36, padding: "6px 10px", background: PAPER, border: `1px solid ${INK}`, fontFamily: font, fontSize: 12, color: INK, cursor: "pointer", textAlign: "left" }}>
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
