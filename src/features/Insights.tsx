import { usePlanFacts } from "../FinancialContext";
import { useState } from "react";
import { Download, Printer, Sparkles } from "lucide-react";
import {
  allocation,
  capacity,
  completion,
  dateIn,
  futureCost,
  required,
  summary,
} from "../engine";
import { money } from "../types";
import {
  Empty,
  NumberField,
  Panel,
  SectionTitle,
  type FeatureProps,
} from "../ui";
import BankingSummaryCard from "./BankingSummaryCard";
export default function Insights({ plan, navigate, workspaceToken }: FeatureProps & { workspaceToken?: string | null }) {
  const verifiedFacts = usePlanFacts(plan);
  const [tab, setTab] = useState("Future twin"),
    [id, setId] = useState(plan.goals[0]?.id ?? ""),
    [extra, setExtra] = useState(500),
    [purchase, setPurchase] = useState(5000);
  const goal = plan.goals.find((g) => g.id === id);
  if (!goal) return <Empty action={() => navigate("goals:new")} />;
  const row = verifiedFacts.allocations.find((r) => r.goal.id === id)!,
    s = verifiedFacts.summary,
    faster = completion(goal, row.amount + Math.max(0, extra)),
    afterPurchase = completion(
      { ...goal, saved: Math.max(0, goal.saved - Math.max(0, purchase)) },
      row.amount,
    );
  const receipt = [
    "TRUSTLINE — REALITY RECEIPT",
    new Date().toLocaleDateString("en-GB"),
    goal.name,
    "Sticker price: " + money(goal.target),
    "Ownership allowance: " + money(goal.extras),
    "Annual price-change assumption: " + goal.annualRate + "%",
    "Horizon: " + goal.months + " months",
    "Future planning target: " + money(futureCost(goal)),
    "Already saved: " + money(goal.saved),
    "Required monthly contribution: " + money(required(goal)),
    "Priority-based allocation: " + money(row.amount),
    "Protected monthly reserve: " + money(plan.profile.reserve),
    "Projected date: " +
      (row.eta === null ? "No feasible date" : dateIn(row.eta)),
    "Whole-plan monthly funding gap: " + money(s.shortfall),
    "Formula: (target + extras) * (1 + rate/100)^(months/12)",
    "No investment return assumed. Prices and dates are scenarios, not forecasts.",
    "Local demo. You stay in control.",
  ].join("\n");
  const exportReceipt = () => {
    const url = URL.createObjectURL(
      new Blob([receipt], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "trustline-reality-receipt.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const tabs = [
    "Future twin",
    "Butterfly effect",
    "Can I buy this?",
    "Goal discovery",
    "Goal DNA",
    "Reality receipt",
  ];
  return (
    <>
      <SectionTitle
        eyebrow="TODAY'S CHOICES. TOMORROW'S POSSIBILITIES."
        title="Meet your possible future"
        description="Transparent experiments that put time, money and trade-offs in perspective."
      />
      <div className="tabs">
        {tabs.map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <BankingSummaryCard navigate={navigate} workspaceToken={workspaceToken} />
      <label className="field" style={{ maxWidth: 400 }}>
        <span>Your selected goal</span>
        <select value={id} onChange={(e) => setId(e.target.value)}>
          {plan.goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      {tab === "Future twin" && (
        <>
          <Panel>
            <SectionTitle
              title="A note from future you"
              description="Same income, same expenses, same monthly contributions. What could that look like?"
            />
            <div className="checkpoints">
              {[6, 12, goal.months].map((m, i) => (
                <div className="checkpoint" key={i}>
                  <span
                    className="eyebrow"
                    style={{ justifyContent: "center" }}
                  >
                    {i === 2 ? "GOAL CHECKPOINT" : m + " MONTHS AHEAD"}
                  </span>
                  <strong>{money(goal.saved + row.amount * m)}</strong>
                  <small>Projected pot · {dateIn(m)}</small>
                  <div className="data-row">
                    <span>Target at that date</span>
                    <strong style={{ fontSize: 12 }}>
                      {money(futureCost(goal, m))}
                    </strong>
                  </div>
                  <small>
                    Reserve contributions across plan:{" "}
                    {money(plan.profile.reserve * m)}
                  </small>
                </div>
              ))}
            </div>
            <div className="chat-answer">
              <Sparkles size={16} /> “At this pace, I could have{" "}
              {money(goal.saved + row.amount * 12)} set aside for{" "}
              {goal.name.toLowerCase()} in a year. My planning target then would
              be {money(futureCost(goal, 12))}. These are possibilities I can
              revisit, not promises.”
            </div>
            <p className="muted" style={{ marginTop: 20 }}>
              No interest, investment return, unexpected expense, income growth
              or automatic reallocation assumed. Reserve contributions are
              accumulated flows, not your actual account balance.
            </p>
          </Panel>
          <Panel>
            <SectionTitle
              title="One price, three possible futures"
              description="Low, base and high assumptions at your chosen deadline."
            />
            <div className="checkpoints">
              {[
                Math.max(0, goal.annualRate - 2),
                goal.annualRate,
                Math.min(30, goal.annualRate + 2),
              ].map((rate, i) => (
                <div className="checkpoint" key={i}>
                  <small>
                    {["LOW", "BASE", "HIGH"][i]} · {rate}% per year
                  </small>
                  <strong>
                    {money(futureCost({ ...goal, annualRate: rate }))}
                  </strong>
                  <small>
                    {money(required({ ...goal, annualRate: rate }))} / month
                    needed
                  </small>
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}
      {tab === "Butterfly effect" && (
        <div className="two-col">
          <Panel>
            <SectionTitle
              title="Small changes can travel far"
              description="Explore an extra monthly contribution to this goal."
            />
            <NumberField
              label="Additional contribution (Rs / month)"
              value={extra}
              max={1000000}
              onChange={setExtra}
            />
            <input
              aria-label="Extra monthly contribution"
              type="range"
              min={0}
              max={10000}
              step={100}
              value={Math.min(extra, 10000)}
              onChange={(e) => setExtra(+e.target.value)}
            />
            <p className="muted" style={{ marginTop: 20 }}>
              This is an experiment. Additional money needs to come from extra
              income, reduced expenses, or a deliberate reallocation. It does
              not appear automatically in your plan.
            </p>
          </Panel>
          <Panel>
            <span className="eyebrow">THE RIPPLE EFFECT</span>
            <div className="big-stat">
              {faster === null ? "Try another amount" : dateIn(faster)}
            </div>
            <div className="data-row">
              <span>Current projection</span>
              <strong>
                {row.eta === null ? "No feasible date" : dateIn(row.eta)}
              </strong>
            </div>
            <div className="data-row">
              <span>Possible time saved</span>
              <strong>
                {faster !== null && row.eta !== null
                  ? Math.max(0, row.eta - faster) + " months"
                  : "A new possible path"}
              </strong>
            </div>
            <div className="data-row">
              <span>Extra contributions in one year</span>
              <strong>{money(Math.max(0, extra) * 12)}</strong>
            </div>
            <button
              className="secondary"
              style={{ marginTop: 20 }}
              onClick={() => navigate("lab")}
            >
              Explore the budget change
            </button>
          </Panel>
        </div>
      )}
      {tab === "Can I buy this?" && (
        <div className="two-col">
          <Panel>
            <SectionTitle
              title="A price tag, in time"
              description="What would this purchase mean if funded from this goal's savings?"
            />
            <NumberField
              label="Purchase amount (Rs)"
              value={purchase}
              onChange={setPurchase}
            />
            <div className="notice green">
              This hypothetical purchase never spends money or changes your
              plan. It is funded only from the selected goal pot, so the monthly
              reserve stays protected.
            </div>
          </Panel>
          <Panel>
            <span className="eyebrow">FINANCIAL AIRBAG</span>
            <div className="big-stat">
              {row.amount > 0
                ? (((Math.max(0, purchase) / row.amount) * 52) / 12).toFixed(
                    1,
                  ) + " weeks"
                : "No contribution yet"}
            </div>
            <p className="muted">
              Equivalent to this goal's current monthly contribution, expressed
              in weeks.
            </p>
            <div className="data-row">
              <span>Purchase within goal pot?</span>
              <strong>
                {purchase <= goal.saved
                  ? "Yes, with a goal trade-off"
                  : "No — exceeds this pot"}
              </strong>
            </div>
            <div className="data-row">
              <span>Goal savings afterwards</span>
              <strong>
                {purchase <= goal.saved
                  ? money(goal.saved - Math.max(0, purchase))
                  : "Not funded"}
              </strong>
            </div>
            <div className="data-row">
              <span>New projected date</span>
              <strong>
                {purchase > goal.saved
                  ? "Not funded"
                  : afterPurchase === null
                    ? "No feasible date"
                    : dateIn(afterPurchase)}
              </strong>
            </div>
            <div className="data-row">
              <span>Protected monthly reserve</span>
              <strong>{money(plan.profile.reserve)}</strong>
            </div>
          </Panel>
        </div>
      )}
      {tab === "Goal discovery" && (
        <Panel>
          <SectionTitle
            title="What could you make room for?"
            description="Illustrative possibilities if all your available goal capacity went to one new goal, starting from zero."
          />
          <div className="checkpoints">
            {[12, 24, 36].map((m) => (
              <div className="checkpoint" key={m}>
                <small>IN {m} MONTHS</small>
                <strong>{money(capacity(plan.profile) * m)}</strong>
                <small>Total contributions</small>
                <div className="data-row">
                  <span>Today's price equivalent</span>
                  <strong style={{ fontSize: 13 }}>
                    {money(
                      (capacity(plan.profile) * m) /
                        Math.pow(1 + goal.annualRate / 100, m / 12),
                    )}
                  </strong>
                </div>
              </div>
            ))}
          </div>
          <div className="notice" style={{ marginTop: 22 }}>
            These ranges would replace the existing allocation, not add to it.
            They use {goal.annualRate}% annual price change and exclude
            ownership costs and investment return.
          </div>
        </Panel>
      )}
      {tab === "Goal DNA" && (
        <Panel>
          <SectionTitle
            title="What moves this goal most?"
            description="Compare changes in monthly requirement. Budget changes affect capacity instead."
          />
          <div className="data-row">
            <span>Current requirement</span>
            <strong>{money(required(goal))} / month</strong>
          </div>
          {[
            [
              "Target price rises 10%",
              required({ ...goal, target: goal.target * 1.1 }),
            ],
            [
              "Annual price change +2 points",
              required({
                ...goal,
                annualRate: Math.min(30, goal.annualRate + 2),
              }),
            ],
            [
              "Deadline extended by 6 months",
              required({ ...goal, months: Math.min(600, goal.months + 6) }),
            ],
            [
              "Extra Rs 5,000 already saved",
              required({ ...goal, saved: goal.saved + 5000 }),
            ],
          ].map(([label, result]) => (
            <div className="data-row" key={label as string}>
              <span>{label}</span>
              <strong>
                {money(result as number)}{" "}
                <small>
                  ({money((result as number) - required(goal))} / mo)
                </small>
              </strong>
            </div>
          ))}
          <div className="data-row">
            <span>Income +Rs 1,000 per month</span>
            <strong>
              Capacity +
              {money(
                capacity({
                  ...plan.profile,
                  income: plan.profile.income + 1000,
                }) - s.capacity,
              )}
            </strong>
          </div>
          <div className="data-row">
            <span>Reserve +Rs 1,000 per month</span>
            <strong>
              Capacity{" "}
              {money(
                capacity({
                  ...plan.profile,
                  reserve: plan.profile.reserve + 1000,
                }) - s.capacity,
              )}
            </strong>
          </div>
        </Panel>
      )}
      {tab === "Reality receipt" && (
        <div className="two-col">
          <article className="receipt">
            <span className="eyebrow">TRUSTLINE · REALITY RECEIPT</span>
            <h3>{goal.name}</h3>
            <p className="muted">
              {new Date().toLocaleDateString("en-GB")} · Assumptions made
              visible
            </p>
            {[
              ["Sticker price", money(goal.target)],
              ["True-cost allowance", money(goal.extras)],
              ["Annual price change", goal.annualRate + "%"],
              ["Horizon", goal.months + " months"],
              ["Future planning target", money(futureCost(goal))],
              ["Already saved", money(goal.saved)],
              ["Required monthly contribution", money(required(goal))],
              ["Priority-based allocation", money(row.amount)],
              ["Protected monthly reserve", money(plan.profile.reserve)],
              [
                "Projected date",
                row.eta === null ? "No feasible date" : dateIn(row.eta),
              ],
            ].map(([a, b]) => (
              <div className="data-row" key={a}>
                <span>{a}</span>
                <strong>{b}</strong>
              </div>
            ))}
            <p className="muted" style={{ marginTop: 20 }}>
              Future target = (sticker price + ownership allowance) × (1 +
              annual rate) ^ years. No investment return assumed. These are
              scenarios, not forecasts.
            </p>
          </article>
          <Panel>
            <SectionTitle
              title="Your plan, in plain sight"
              description="Keep a snapshot of the assumptions behind this decision."
            />
            <div className="inline-actions">
              <button className="primary" onClick={exportReceipt}>
                <Download size={15} /> Download receipt
              </button>
              <button className="secondary" onClick={() => window.print()}>
                <Printer size={15} /> Print
              </button>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
