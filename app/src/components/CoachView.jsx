import React, { useState, useRef, useEffect } from "react";
import { Loader2, Mic, Send } from "lucide-react";
import { INK, PAPER, MUTED, MACRO_COLORS } from "../theme.js";
import { dateKey } from "../lib/meals.js";
import { askCoach } from "../api.js";
import { listenOnce } from "../lib/speech.js";
import { CoachReply } from "./CoachReply.jsx";

const STARTERS = ["How was my protein this week?", "How did today go?", "What should I eat more of?"];

export function CoachView({ meals, workouts = [], health, historySummary, goals, prefs, savedMessages, onMessagesChange }) {
  const [messages, setMessages] = useState(savedMessages || [
    { role: "assistant", text: "Ask me anything about your meals. Type, tap the mic, or pick a question:" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (onMessagesChange) onMessagesChange(messages);
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const buildContext = () => {
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = dateKey(d);
      const entry = historySummary[key];
      if (entry && entry.mealCount > 0) {
        days.push({
          date: key,
          calories: Math.round(entry.calories),
          protein: Math.round(entry.protein),
          carbs: Math.round(entry.carbs),
          fat: Math.round(entry.fat),
          fiber: Math.round(entry.fiber),
        });
      }
    }
    const todayMeals = meals
      .filter((m) => m.status === "done")
      .map((m) => ({
        time: m.time,
        items: (m.items || []).map((it) => ({
          name: it.name,
          grams: Math.round(it.estimated_grams),
          calories: Math.round(it.calories),
          protein_g: Math.round(it.protein_g),
          carbs_g: Math.round(it.carbs_g),
          fat_g: Math.round(it.fat_g),
          fiber_g: Math.round(it.fiber_g),
        })),
      }));
    const todayWorkouts = workouts.map((w) => ({ name: w.name, minutes: w.minutes, kcalBurned: w.kcal, from: w.source === "healthconnect" ? w.app : "added by hand" }));
    return { goals, last14Days: days, todayMeals, todayWorkouts, todayHealth: health || undefined, prefs: prefs || undefined };
  };

  const send = async (raw) => {
    const question = (raw || "").trim();
    if (!question || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setLoading(true);
    try {
      const context = buildContext();
      const { reply, answer } = await askCoach(question, context);
      setMessages((prev) => [...prev, { role: "assistant", text: answer, reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "assistant", text: `Sorry, I couldn't get an answer. ${err.message || ""}`.trim(), error: true }]);
    } finally {
      setLoading(false);
    }
  };

  // Speak the question; it lands in the box so you can check it, then send.
  const speak = async () => {
    setMicError(null);
    setListening(true);
    try {
      const said = (await listenOnce()).trim();
      if (said) setInput(said);
      else setMicError("Didn't catch that. Tap the mic and try again.");
    } catch (e) {
      setMicError(e.message || "Voice input failed. You can type instead.");
    } finally {
      setListening(false);
    }
  };

  const lastAssistant = messages.reduce((idx, m, i) => (m.role === "assistant" ? i : idx), -1);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "64vh" }}>
      <div
        ref={scrollRef}
        style={{ flex: 1, overflowY: "auto", background: PAPER, border: `3px solid ${INK}`, padding: 14, marginBottom: 12, display: "flex", flexDirection: "column", gap: 12 }}
      >
        {messages.map((m, i) => (
          m.role === "user" ? (
            <div key={i} style={{ alignSelf: "flex-end", maxWidth: "85%", background: INK, color: PAPER, padding: "8px 12px", fontFamily: "'Archivo', sans-serif", fontSize: 13, lineHeight: 1.4 }}>
              {m.text}
            </div>
          ) : (
            <div key={i} style={{ alignSelf: "stretch", background: "#EFEBDD", border: `1px solid ${m.error ? MACRO_COLORS.protein : MUTED}`, padding: 12 }}>
              {m.reply ? (
                <CoachReply reply={m.reply} onAsk={send} showFollowUps={i === lastAssistant && !loading} />
              ) : (
                <div style={{ fontFamily: "'Archivo', sans-serif", fontSize: 13, lineHeight: 1.45, color: m.error ? MACRO_COLORS.protein : INK, whiteSpace: "pre-line" }}>{m.text}</div>
              )}
              {i === 0 && messages.length === 1 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                  {STARTERS.map((q) => (
                    <button key={q} onClick={() => send(q)} style={{ minHeight: 36, padding: "6px 10px", background: PAPER, border: `1px solid ${INK}`, fontFamily: "'Archivo', sans-serif", fontSize: 12, color: INK, cursor: "pointer" }}>
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        ))}
        {loading && (
          <div style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 6, color: MUTED, fontFamily: "'Archivo', sans-serif", fontSize: 12 }}>
            <Loader2 size={14} className="spin" /> Looking at your meals…
          </div>
        )}
      </div>
      {micError && <div style={{ fontFamily: "'Archivo', sans-serif", fontSize: 12, color: MACRO_COLORS.protein, marginBottom: 6 }}>{micError}</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={speak}
          disabled={listening || loading}
          aria-label={listening ? "Listening" : "Ask by voice"}
          style={{ width: 48, height: 48, flexShrink: 0, borderRadius: "50%", background: listening ? MACRO_COLORS.protein : PAPER, color: listening ? PAPER : INK, border: `2px solid ${INK}`, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}
        >
          {listening ? <Loader2 size={20} className="spin" /> : <Mic size={20} />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send(input)}
          placeholder={listening ? "Listening…" : "Ask or tap the mic…"}
          aria-label="Your question"
          style={{ flex: 1, minWidth: 0, border: `2px solid ${INK}`, padding: "10px 12px", fontSize: 14, fontFamily: "'Archivo', sans-serif", background: PAPER, color: INK, boxSizing: "border-box" }}
        />
        <button
          onClick={() => send(input)}
          disabled={loading || !input.trim()}
          aria-label="Send"
          style={{ width: 52, flexShrink: 0, background: INK, color: PAPER, border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: loading ? "default" : "pointer", opacity: loading || !input.trim() ? 0.5 : 1 }}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
