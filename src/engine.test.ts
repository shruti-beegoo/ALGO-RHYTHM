import { describe, it, expect } from "vitest";
import {
  allocation,
  capacity,
  completion,
  futureCost,
  required,
  summary,
  validatePlan,
} from "./engine";
import { seed, type Goal } from "./types";
const goal: Goal = {
  id: "t",
  name: "Test",
  category: "Other",
  target: 12000,
  saved: 0,
  months: 12,
  priority: 1,
  annualRate: 0,
  extras: 0,
};
describe("deterministic financial engine", () => {
  it("calculates gaps and ownership costs", () => {
    expect(required(goal)).toBe(1000);
    expect(required({ ...goal, extras: 1200, saved: 2400 })).toBe(900);
  });
  it("compounds annual price changes", () =>
    expect(futureCost({ ...goal, annualRate: 10, months: 24 })).toBeCloseTo(
      14520,
    ));
  it("preserves reserve and clamps negative capacity", () => {
    expect(capacity(seed.profile)).toBe(18000);
    expect(capacity({ ...seed.profile, income: 100 })).toBe(0);
  });
  it("allocates to user priority without spending money twice", () => {
    const rows = allocation(seed);
    expect(rows[0].goal.id).toBe("g3");
    expect(rows.reduce((s, r) => s + r.amount, 0)).toBeLessThanOrEqual(
      capacity(seed.profile),
    );
    expect(summary(seed).shortfall).toBeGreaterThan(0);
  });
  it("handles completed goals and zero contributions", () => {
    expect(completion({ ...goal, saved: 12000 }, 0)).toBe(0);
    expect(completion(goal, 0)).toBeNull();
    expect(completion(goal, 1000)).toBe(12);
  });
  it("recalculates future cost at the projected date", () =>
    expect(completion({ ...goal, annualRate: 10 }, 1000)).toBe(14));
  it("rejects malformed, nonfinite, duplicate and invalid input", () => {
    expect(validatePlan(seed)).toBe(true);
    expect(validatePlan({ ...seed, goals: [{ ...goal, months: 0 }] })).toBe(
      false,
    );
    expect(
      validatePlan({ ...seed, profile: { ...seed.profile, income: Infinity } }),
    ).toBe(false);
    expect(validatePlan({ ...seed, goals: [goal, goal] })).toBe(false);
  });
});

describe("planning boundaries", () => {
  it("checks already funded goals against a future deadline", () => {
    expect(
      completion({ ...goal, saved: 12000, annualRate: 10 }, 0, 1),
    ).toBeNull();
    expect(completion({ ...goal, saved: 12000, annualRate: 0 }, 0, 1)).toBe(1);
  });
  it("rejects null goal records without throwing", () => {
    expect(validatePlan({ ...seed, goals: [null] })).toBe(false);
  });
});
