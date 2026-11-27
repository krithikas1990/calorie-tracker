// Shared helpers for calling Claude from the serverless functions.

export const MODEL = "claude-sonnet-5";

export function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

// Turns the household's renamed foods into prompt lines.
export function knownFoodsText(knownFoods) {
  if (!Array.isArray(knownFoods) || knownFoods.length === 0) return "";
  const lines = knownFoods
    .filter((f) => f && typeof f.to === "string" && typeof f.from === "string")
    .slice(0, 60)
    .map((f) => `- "${f.from.slice(0, 80)}" is called "${f.to.slice(0, 80)}" in this household`);
  if (lines.length === 0) return "";
  return `\n\nThis household has corrected food names before:\n${lines.join("\n")}\nIf a dish matches one of these, use the household's name for it and give nutrition for that dish. Only use these names when the dish genuinely matches; otherwise identify foods normally.`;
}

export const ITEMS_JSON_SHAPE = `Record your answer by calling the record_meal tool, once, with every food item. Set "confident" to false when you are unsure what the dish is (for example a regional dish that could be several things); set it to true when the identification is clear. If the dish matches a household name you were given, set confident to true. All numbers are plain numbers: grams, kcal and grams of each nutrient for the whole portion.`;

// Forcing a tool call makes the model return a real JSON object, so a
// stray quote or "150 ml" in its reply can no longer break the parsing.
const MEAL_TOOL = {
  name: "record_meal",
  description: "Record the food items in this meal with their estimated weight and nutrition.",
  input_schema: {
    type: "object",
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            name: { type: "string" },
            estimated_grams: { type: "number" },
            calories: { type: "number" },
            protein_g: { type: "number" },
            carbs_g: { type: "number" },
            fat_g: { type: "number" },
            fiber_g: { type: "number" },
            confident: { type: "boolean" },
          },
          required: ["name", "estimated_grams", "calories", "protein_g", "carbs_g", "fat_g", "fiber_g", "confident"],
        },
      },
      note: { type: "string", description: "One short sentence on estimation confidence or ambiguity, or why no food was found." },
    },
    required: ["items", "note"],
  },
};

export function toNumber(v) {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

// Forces one tool call and returns its input object (always real JSON).
export async function callClaudeTool({ system, content, tool, maxTokens = 1500 }) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      tools: [tool],
      tool_choice: { type: "tool", name: tool.name },
      messages: [{ role: "user", content }],
    }),
  });

  if (!response.ok) {
    const err = new Error("Anthropic API error");
    err.status = 502;
    err.detail = await response.text();
    throw err;
  }

  const data = await response.json();
  const block = (data.content || []).find((b) => b.type === "tool_use");
  if (!block || !block.input || typeof block.input !== "object") {
    const err = new Error("The answer came back incomplete. Please try again.");
    err.status = 502;
    throw err;
  }
  return block.input;
}

// Returns { items, note } for a meal, always well-formed.
export async function callClaudeForMeal({ system, content, maxTokens = 1500 }) {
  const input = await callClaudeTool({ system, content, tool: MEAL_TOOL, maxTokens });
  if (!Array.isArray(input.items)) {
    const err = new Error("The estimate came back incomplete. Please try again.");
    err.status = 502;
    throw err;
  }
  const items = input.items
    .filter((it) => it && typeof it.name === "string" && it.name.trim())
    .map((it) => ({
      name: it.name.trim(),
      estimated_grams: toNumber(it.estimated_grams),
      calories: toNumber(it.calories),
      protein_g: toNumber(it.protein_g),
      carbs_g: toNumber(it.carbs_g),
      fat_g: toNumber(it.fat_g),
      fiber_g: toNumber(it.fiber_g),
      confident: it.confident !== false,
    }));
  return { items, note: typeof input.note === "string" ? input.note : "" };
}
