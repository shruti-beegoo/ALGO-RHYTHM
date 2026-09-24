import { usePlanFacts } from "../FinancialContext";
import { CoachButton } from "../Coach";
import { useState } from "react";
import { ArrowRight, RotateCcw, FlaskConical } from "lucide-react";
import { allocation, capacity, dateIn, summary } from "../engine";
import { money } from "../types";
import {
  Empty,
  NumberField,
  Panel,
  SectionTitle,
  type FeatureProps,
} from "../ui";
export default function Lab({ plan, update, notify, navigate }: FeatureProps) {
  const verifiedFacts = usePlanFacts(plan);
  const [chamberScenario] = useState(() => {
    try { return sessionStorage.getItem("trustline-chamber-scenario") ?? ""; } catch { return ""; }
  });
  const [id, setId] = useState(plan.goals[0]?.id ?? "");
  const [income, setIncome] = useState(0),
    [expense, setExpense] = useState(0),
    [shock, setShock] = useState(0),
    [months, setMonths] = useState(0),
    [rate, setRate] = useState<number | null>(null),
    [target, setTarget] = useState<number | null>(null),
    [saved, setSaved] = useState<number | null>(null);
  const original = plan.goals.find((g) => g.id === id);
  if (!original) return <Empty action={() => navigate("goals:new")} />;
  const g = {
    ...original,
    months: Math.max(1, original.months + months),
    annualRate: rate ?? original.annualRate,
    target: target ?? original.target,
    saved: Math.max(0, (saved ?? original.saved) - shock),
  };
  const candidate = {
    profile: {
      ...plan.profile,
      income: Math.min(1e9, Math.max(0, plan.profile.income + income)),
      living: Math.min(1e9, Math.max(0, plan.profile.living + expense)),
    },
    goals: plan.goals.map((x) => (x.id === id ? g : x)),
  };
  const before = verifiedFacts.summary,
    after = summary(candidate),
    r = allocation(candidate).find((x) => x.goal.id === id)!;
  const reset = () => {
    setIncome(0);
    setExpense(0);
    setShock(0);
    setMonths(0);
    setRate(null);
    setTarget(null);
    setSaved(null);
  };
  return (
    <>
      <SectionTitle
        eyebrow="A SAFE SPACE FOR WHAT IF"
        title="A small change. A different future."
        description="Try a scenario without changing your plan. Apply it only when it feels right."
        action={
          <button className="secondary" onClick={reset}>
            <RotateCcw size={14} /> Reset scenario
          </button>
        }
      />
      {chamberScenario && (
        <div className="chamber-imported-scenario">
          <span>FROM YOUR AI CHAMBER</span>
          <strong>{chamberScenario}</strong>
          <p>Use the controls below to test the suggested change. Your saved plan stays unchanged until you choose Apply.</p>
        </div>
      )}
      <div className="coach-entry">
        <CoachButton
          goalId={id}
          question="I want to explore a change to this goal."
          label="Describe a scenario"
        />
        <p>
          Tell the coach what you want to change, then review a calculated
          preview.
        </p>
      </div>
      <div className="two-col">
        <Panel>
          <span className="eyebrow">
            <FlaskConical size={14} /> YOUR EXPERIMENT
          </span>
          <label className="field" style={{ marginTop: 20 }}>
            <span>Explore a goal</span>
            <select
              value={id}
              onChange={(e) => {
                setId(e.target.value);
                reset();
              }}
            >
              {plan.goals.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <div className="range-label">
            <span>Monthly income change</span>
            <strong>
              {income >= 0 ? "+" : ""}
              {money(income)}
            </strong>
          </div>
          <input
            aria-label="Monthly income change"
            type="range"
            min={-plan.profile.income}
            max={20000}
            step={500}
            value={income}
            onChange={(e) => setIncome(+e.target.value)}
          />
          <div className="range-label">
            <span>Daily living expense change</span>
            <strong>
              {expense >= 0 ? "+" : ""}
              {money(expense)}
            </strong>
          </div>
          <input
            aria-label="Daily living expense change"
            type="range"
            min={-plan.profile.living}
            max={20000}
            step={250}
            value={expense}
            onChange={(e) => setExpense(+e.target.value)}
          />
          <div className="range-label">
            <span>Timeline change</span>
            <strong>
              {months >= 0 ? "+" : ""}
              {months} months
            </strong>
          </div>
          <input
            aria-label="Timeline change"
            type="range"
            min={1 - original.months}
            max={Math.min(60, 600 - original.months)}
            value={months}
            onChange={(e) => setMonths(+e.target.value)}
          />
          <div className="form-grid" style={{ marginTop: 24 }}>
            <NumberField
              label="Target sticker price (Rs)"
              min={1}
              value={target ?? original.target}
              onChange={setTarget}
            />
            <NumberField
              label="Current goal savings (Rs)"
              value={saved ?? original.saved}
              onChange={setSaved}
            />
            <NumberField
              label="Annual price change (%)"
              max={30}
              step={0.1}
              value={rate ?? original.annualRate}
              onChange={setRate}
            />
            <NumberField
              label="One-off life shock (Rs)"
              max={saved ?? original.saved}
              value={shock}
              onChange={setShock}
              hint="Deducted once from this goal's savings, not from the monthly reserve."
            />
          </div>
          <div className="inline-actions">
            <button
              className="secondary"
              onClick={() => {
                setIncome(-Math.round(plan.profile.income * 0.2));
                setExpense(0);
                setShock(0);
              }}
            >
              Income drops 20%
            </button>
            <button
              className="secondary"
              onClick={() => {
                setIncome(0);
                setExpense(1000);
                setShock(0);
              }}
            >
              Living costs +Rs 1,000
            </button>
          </div>
        </Panel>
        <div className="stack">
          <Panel>
            <span className="eyebrow">YOUR SCENARIO, CALCULATED</span>
            <div className="big-stat">{money(after.capacity)}</div>
            <p className="muted">
              Monthly capacity · {money(after.capacity - before.capacity)}{" "}
              change
            </p>
            <div className="data-row">
              <span>Combined monthly requirement</span>
              <strong>{money(after.required)}</strong>
            </div>
            <div className="data-row">
              <span>Combined funding gap</span>
              <strong>{money(after.shortfall)}</strong>
            </div>
            <div className="data-row">
              <span>Selected goal contribution</span>
              <strong>{money(r.amount)} / month</strong>
            </div>
            <div className="data-row">
              <span>Selected goal projection</span>
              <strong>
                {r.eta === null ? "No feasible date" : dateIn(r.eta)}
              </strong>
            </div>
            <div className="data-row">
              <span>Protected monthly reserve</span>
              <strong>{money(candidate.profile.reserve)}</strong>
            </div>
            <div className="result-highlight">
              <h3>
                {after.shortfall < 1
                  ? "Your goals fit this scenario."
                  : "There is still a trade-off to explore."}
              </h3>
              <p style={{ marginTop: 10 }}>
                {after.shortfall < before.shortfall
                  ? "This change reduces the pressure on your plan."
                  : "Compare the funding gap with your original plan before deciding."}{" "}
                Scenario savings do not assume interest or investment returns.
              </p>
            </div>
            <button
              className="primary"
              style={{ marginTop: 24, width: "100%" }}
              disabled={
                shock > (saved ?? original.saved) ||
                g.target < 1 ||
                g.saved > 1e9 ||
                g.target > 1e9 ||
                g.annualRate < 0 ||
                g.annualRate > 30 ||
                shock < 0
              }
              onClick={() => {
                update(candidate);
                reset();
                notify("Scenario applied to your plan.");
                navigate("life-map");
              }}
            >
              Apply this scenario <ArrowRight size={16} />
            </button>
          </Panel>
          <div className="notice green">
            Your current plan has {money(capacity(plan.profile))} available each
            month. Experiments remain separate until you choose “Apply this
            scenario”.
          </div>
        </div>
      </div>
    </>
  );
}
