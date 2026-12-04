// Daily goals worked out from a few facts about you, so nobody has to
// guess what "65 g fat" should be. Mifflin–St Jeor for energy used at
// rest, times how active you are, then a gentle change for the goal.

export const ACTIVITY = [
  { id: "sitting", label: "Mostly sitting", factor: 1.2 },
  { id: "walking", label: "Some walking", factor: 1.375 },
  { id: "active", label: "Active", factor: 1.55 },
  { id: "very", label: "Very active", factor: 1.725 },
];
export const AIMS = [
  { id: "lose", label: "Lose slowly", delta: -300, note: "about 300 kcal under what you use, for slow, steady loss (around ¼ kg a week)" },
  { id: "stay", label: "Stay", delta: 0, note: "about what you use, to stay where you are" },
  { id: "gain", label: "Gain", delta: 250, note: "about 250 kcal over what you use, for slow gain" },
];

export function profileComplete(p) {
  return p && p.age >= 15 && p.age <= 100 && p.heightCm >= 120 && p.heightCm <= 220 && p.weightKg >= 30 && p.weightKg <= 250 && (p.sex === "woman" || p.sex === "man");
}

export function workOutGoals(p) {
  if (!profileComplete(p)) return null;
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "man" ? 5 : -161);
  const act = ACTIVITY.find((a) => a.id === p.activity) || ACTIVITY[1];
  const aim = AIMS.find((a) => a.id === p.aim) || AIMS[1];
  const floor = p.sex === "man" ? 1500 : 1200;
  const calories = Math.max(floor, Math.round((bmr * act.factor + aim.delta) / 10) * 10);
  const protein = Math.round(p.weightKg * (act.id === "active" || act.id === "very" ? 1.4 : 1.2));
  const fat = Math.round((calories * 0.28) / 9);
  const fiber = Math.max(25, Math.round((calories / 1000) * 14));
  const carbs = Math.max(100, Math.round((calories - protein * 4 - fat * 9) / 4));
  return { calories, protein, carbs, fat, fiber };
}

export const aimNote = (p) => (AIMS.find((a) => a.id === (p && p.aim)) || AIMS[1]).note;
