import { allowRequest } from "../lib/rateLimit.js";
import { setCors, callClaudeTool } from "../lib/claude.js";

// This runs on Vercel's servers, NOT on the phone — same pattern as analyze.js.
// Takes a question plus a summary of the user's recent logged data, and asks
// Claude to answer as a grounded nutrition coach (not a generic chatbot).
// The answer comes back in parts (headline, numbers, points, one tip) so the
// app can show it as a card instead of a paragraph.

const SYSTEM_PROMPT = `You are a friendly, knowledgeable nutrition coach helping someone understand their own food log. Many of their meals are home-cooked South Indian food.

You will be given:
1. The user's daily nutrition goals
2. A summary of their last 14 days of logged totals (calories, protein, carbs, fat, fiber)
3. Today's individual meals in detail
4. Today's workouts, if any (calories burned are shown separately and do not change the calorie goal)
5. Today's health check-in, if any: water, sleep, weight, mood, symptoms, temperature, fasting
6. Their question

You are not a doctor and must never diagnose. If symptoms or a fever come up, you may note what they logged and what moved together with food, and suggest seeing a doctor when something sounds persistent or serious (for example a fever over 2 to 3 days, or strong pain).

Answer using ONLY the data provided — do not invent numbers or assume days/meals that aren't in the data. If the data doesn't cover what they're asking (e.g. they ask about a day with no log), say so honestly in the headline rather than guessing.

If you are given their food preferences, every suggestion must fit them: never suggest something that breaks their diet (or today's veg-only day), contains one of their allergies, or is a food they don't eat; go easy on foods that don't suit them; and if they keep a fast, suggest fasting-friendly foods for it. Say which preference you followed in the tip's wording only when it helps.

Be warm and encouraging, but honest — if their data shows a real gap (e.g. consistently low protein or fiber), say so plainly and suggest a concrete, practical adjustment using everyday foods. You are not a doctor — for anything medical, suggest they consult one.

Reply by calling the coach_reply tool. Keep it short and scannable:
- headline: the direct answer in one sentence (max ~20 words).
- stats: 0 to 4 numbers that back up the answer, each with a short label, the value with its unit, the target if there is one, and whether it is good, low, high or neutral against that target. Leave stats empty when no numbers matter.
- points: 0 to 3 short bullet points (max ~15 words each) with the most useful details. No repeating the headline or the stats.
- tip: one concrete thing to try next, or an empty string.
- follow_ups: 2 or 3 short questions (max ~7 words) they might want to ask next.`;

const COACH_TOOL = {
  name: "coach_reply",
  description: "Reply to the user's question about their food log.",
  input_schema: {
    type: "object",
    properties: {
      headline: { type: "string" },
      stats: {
        type: "array",
        items: {
          type: "object",
          properties: {
            label: { type: "string", description: "e.g. 'Protein, 7-day avg'" },
            value: { type: "string", description: "e.g. '52 g'" },
            target: { type: "string", description: "e.g. '90 g', or empty" },
            status: { type: "string", enum: ["good", "low", "high", "neutral"] },
          },
          required: ["label", "value", "status"],
        },
      },
      points: { type: "array", items: { type: "string" } },
      tip: { type: "string" },
      follow_ups: { type: "array", items: { type: "string" } },
    },
    required: ["headline", "stats", "points", "tip", "follow_ups"],
  },
};

const STATUSES = ["good", "low", "high", "neutral"];
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function cleanReply(input) {
  return {
    headline: str(input.headline, 300),
    stats: (Array.isArray(input.stats) ? input.stats : [])
      .filter((s) => s && str(s.label, 60) && str(s.value, 30))
      .slice(0, 4)
      .map((s) => ({
        label: str(s.label, 60),
        value: str(s.value, 30),
        target: str(s.target, 30),
        status: STATUSES.includes(s.status) ? s.status : "neutral",
      })),
    points: (Array.isArray(input.points) ? input.points : []).map((p) => str(p, 200)).filter(Boolean).slice(0, 3),
    tip: str(input.tip, 300),
    follow_ups: (Array.isArray(input.follow_ups) ? input.follow_ups : []).map((q) => str(q, 80)).filter(Boolean).slice(0, 3),
  };
}

// Plain-text version, for older app versions that only read `answer`.
function asText(r) {
  const lines = [r.headline];
  for (const s of r.stats) lines.push(`${s.label}: ${s.value}${s.target ? ` of ${s.target}` : ""}`);
  for (const p of r.points) lines.push(`• ${p}`);
  if (r.tip) lines.push(`Try this: ${r.tip}`);
  return lines.filter(Boolean).join("\n");
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!allowRequest(req, res, "insights", 60)) return;

  const { question, context } = req.body || {};
  if (!question) return res.status(400).json({ error: "No question provided" });
  if (!context) return res.status(400).json({ error: "No context provided" });
  if (String(question).length > 1000) return res.status(400).json({ error: "Question is too long" });
  if (JSON.stringify(context).length > 100000) return res.status(400).json({ error: "Too much data sent" });

  const userMessage = `Goals: ${JSON.stringify(context.goals)}

Last 14 days summary: ${JSON.stringify(context.last14Days)}

Today's meals: ${JSON.stringify(context.todayMeals)}

Today's workouts: ${JSON.stringify(context.todayWorkouts || [])}

Today's health check-in: ${JSON.stringify(context.todayHealth || {})}
${context.prefs ? `\nFood preferences: ${JSON.stringify(context.prefs).slice(0, 2000)}\n` : ""}
Question: ${question}`;

  try {
    const input = await callClaudeTool({ system: SYSTEM_PROMPT, content: userMessage, tool: COACH_TOOL, maxTokens: 800 });
    const reply = cleanReply(input);
    if (!reply.headline) return res.status(502).json({ error: "The coach's answer came back empty. Please try again." });
    return res.status(200).json({ reply, answer: asText(reply) });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || "Server error", detail: err.detail });
  }
}
