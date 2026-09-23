import type { Goal, Plan, Profile } from "./types";
export const expenses = (p: Profile) =>
  p.living + p.commitments + p.mobility + p.wellbeing;
export const capacity = (p: Profile) =>
  Math.max(0, p.income - expenses(p) - p.reserve);
export const futureCost = (g: Goal, months = g.months) =>
  (g.target + g.extras) * Math.pow(1 + g.annualRate / 100, months / 12);
export const required = (g: Goal) =>
  Math.max(0, futureCost(g) - g.saved) / g.months;
export const progress = (g: Goal) =>
  Math.min(100, (g.saved / futureCost(g)) * 100);
export function allocation(plan: Plan) {
  let remaining = capacity(plan.profile);
  return [...plan.goals]
    .sort((a, b) => a.priority - b.priority)
    .map((g) => {
      const need = required(g);
      const amount = Math.min(remaining, need);
      remaining -= amount;
      return {
        goal: g,
        need,
        amount,
        gap: Math.max(0, need - amount),
        eta: completion(g, amount),
      };
    });
}
export function completion(
  g: Goal,
  monthly: number,
  earliestMonth = 0,
): number | null {
  if (g.saved >= futureCost(g, earliestMonth)) return earliestMonth;
  if (monthly <= 0) return null;
  for (let m = Math.max(1, earliestMonth); m <= 600; m++)
    if (g.saved + monthly * m >= futureCost(g, m)) return m;
  return null;
}
export function summary(plan: Plan) {
  const total = plan.goals.reduce((s, g) => s + required(g), 0);
  return {
    capacity: capacity(plan.profile),
    required: total,
    shortfall: Math.max(0, total - capacity(plan.profile)),
    saved: plan.goals.reduce((s, g) => s + g.saved, 0),
  };
}
export const dateIn = (months: number | null) =>
  months === null
    ? "Beyond 50-year model"
    : new Date(
        new Date().getFullYear(),
        new Date().getMonth() + months,
        1,
      ).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
export function validatePlan(value: unknown): value is Plan {
  const p = value as Plan;
  const finite = (n: unknown, max = 1e9) =>
    typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max;
  return (
    !!p &&
    !!p.profile &&
    [
      "income",
      "living",
      "commitments",
      "mobility",
      "wellbeing",
      "reserve",
    ].every((k) => finite(p.profile[k as keyof Profile])) &&
    Array.isArray(p.goals) &&
    p.goals.length <= 30 &&
    p.goals.every((g) => g !== null && typeof g === "object") &&
    new Set(p.goals.map((g) => g.id)).size === p.goals.length &&
    p.goals.every(
      (g) =>
        typeof g.id === "string" &&
        typeof g.name === "string" &&
        g.name.trim().length > 0 &&
        g.name.length <= 80 &&
        [
          "Travel",
          "Vehicle",
          "Education",
          "Home",
          "Technology",
          "Other",
        ].includes(g.category) &&
        finite(g.target) &&
        g.target > 0 &&
        finite(g.saved) &&
        finite(g.extras) &&
        finite(g.months, 600) &&
        g.months >= 1 &&
        Number.isInteger(g.months) &&
        finite(g.priority, 30) &&
        g.priority >= 1 &&
        finite(g.annualRate, 30),
    )
  );
}
