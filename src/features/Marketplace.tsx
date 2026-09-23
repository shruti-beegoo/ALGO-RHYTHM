import { usePlanFacts } from "../FinancialContext";
import { CoachButton } from "../Coach";
import catalogueData from "../../shared/catalogue.json";
import { useState } from "react";
import { ShoppingBag, ArrowRight, ShieldCheck } from "lucide-react";
import { allocation, futureCost, required, summary } from "../engine";
import { money, type Category } from "../types";
import {
  Empty,
  GoalIcon,
  NumberField,
  Panel,
  SectionTitle,
  type FeatureProps,
} from "../ui";
const catalogue = catalogueData as {
  id: string;
  name: string;
  category: Category;
  price: number;
  extras: number;
  condition: string;
  detail: string;
}[];
export default function Marketplace({
  plan,
  update,
  notify,
  navigate,
}: FeatureProps) {
  const verifiedFacts = usePlanFacts(plan);
  const [id, setId] = useState(plan.goals[0]?.id ?? ""),
    [condition, setCondition] = useState("Any"),
    [limit, setLimit] = useState(1000000);
  const goal = plan.goals.find((g) => g.id === id);
  if (!goal) return <Empty action={() => navigate("goals:new")} />;
  const matches = catalogue
    .filter(
      (p) =>
        p.category === goal.category &&
        p.price <= limit &&
        (condition === "Any" || p.condition === condition),
    )
    .sort((a, b) => a.price + a.extras - (b.price + b.extras));
  const base = verifiedFacts.summary;
  return (
    <>
      <SectionTitle
        eyebrow="SAME DREAM. A DIFFERENT WAY THERE."
        title="Find your financial fit"
        description="Explore alternatives through the lens of your plan, not just the sticker price."
      />
      <div className="notice">
        <ShoppingBag size={18} />
        <span>
          Illustrative demo catalogue — prices, availability and ownership
          allowances are synthetic. Nothing here is a live merchant offer, and
          no purchase is made.
        </span>
      </div>
      <Panel>
        <div className="form-grid">
          <label className="field">
            <span>Find alternatives for</span>
            <select value={id} onChange={(e) => setId(e.target.value)}>
              {plan.goals.map((g) => (
                <option value={g.id} key={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <NumberField
            label="Maximum sticker price (Rs)"
            value={limit}
            onChange={setLimit}
          />
          <label className="field">
            <span>Your condition preference</span>
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
            >
              {["Any", "New", "Pre-owned", "Refurbished", "Standard"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </label>
          <div className="field">
            <span>Your current planning target</span>
            <strong style={{ fontSize: 24 }}>{money(futureCost(goal))}</strong>
            <small>
              {money(required(goal))} / month needed, including true cost and
              future-price assumptions.
            </small>
          </div>
        </div>
      </Panel>
      <div className="coach-entry">
        <CoachButton
          goalId={id}
          mode="smartmatch"
          question="Help me compare financially suitable alternatives for this goal."
          label="Help me compare"
        />
        <p>Discuss your requirements before choosing an alternative.</p>
      </div>
      <div className="three-col" style={{ marginTop: 24 }}>
        {matches.map((p) => {
          const alt = { ...goal, target: p.price, extras: p.extras };
          const next = {
            ...plan,
            goals: plan.goals.map((g) => (g.id === id ? alt : g)),
          };
          const after = summary(next),
            row = allocation(next).find((r) => r.goal.id === id)!;
          return (
            <Panel className="market-card" key={p.id}>
              <div className="product-art">
                <GoalIcon category={p.category} />
                <span className="pill">{p.condition} · Sample option</span>
              </div>
              <div className="market-body">
                <span className="eyebrow">{p.category}</span>
                <h3>{p.name}</h3>
                <p>{p.detail}</p>
                <div className="big-stat">{money(p.price)}</div>
                <div className="data-row">
                  <span>Ownership allowance</span>
                  <strong>{money(p.extras)}</strong>
                </div>
                <div className="data-row">
                  <span>Future planning target</span>
                  <strong>{money(futureCost(alt))}</strong>
                </div>
                <div className="data-row">
                  <span>Monthly requirement</span>
                  <strong>{money(required(alt))}</strong>
                </div>
                <div className="data-row">
                  <span>Monthly requirement change</span>
                  <strong>{money(required(alt) - required(goal))}</strong>
                </div>
                <div className="data-row">
                  <span>Whole-plan funding gap</span>
                  <strong>{money(after.shortfall)}</strong>
                </div>
                <p className="muted">
                  {after.shortfall < base.shortfall
                    ? "Less pressure on other goals."
                    : "Review the effect on other goals."}{" "}
                  {row.gap < 1
                    ? "This option fits its priority allocation."
                    : "This option still needs a different timeline."}
                </p>
                <span className="pill success">
                  <ShieldCheck size={12} /> Reserve stays{" "}
                  {money(plan.profile.reserve)} / mo
                </span>
                <button
                  className="primary"
                  onClick={() => {
                    update({
                      ...next,
                      goals: next.goals.map((g) =>
                        g.id === id ? { ...g, name: p.name } : g,
                      ),
                    });
                    notify(
                      "Alternative selected. True cost and your whole plan have been recalculated.",
                    );
                    navigate("life-map");
                  }}
                >
                  Choose this alternative <ArrowRight size={14} />
                </button>
              </div>
            </Panel>
          );
        })}
      </div>
      {!matches.length && (
        <div className="empty">
          <ShoppingBag />
          <h3>No matches within these preferences</h3>
          <p>
            Try a higher limit or another condition. Your original goal is still
            safe.
          </p>
          <button
            className="secondary"
            onClick={() => {
              setCondition("Any");
              setLimit(1000000);
            }}
          >
            Reset filters
          </button>
        </div>
      )}
    </>
  );
}
