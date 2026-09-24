import { CoachButton } from "../Coach";
import catalogueData from "../../shared/catalogue.json";
import { useEffect, useState } from "react";
import { ShoppingBag, ArrowRight, ShieldCheck } from "lucide-react";
import { allocation, futureCost, required, summary } from "../engine";
import { money, type Category } from "../types";
import { api } from "../api";
import {
  Empty,
  GoalIcon,
  NumberField,
  Panel,
  SectionTitle,
  type FeatureProps,
} from "../ui";
type MarketplaceOption = {
  id: string;
  name: string;
  category: Category;
  price: number;
  extras: number;
  condition: string;
  detail: string;
  monthlyRequired: number;
  futureTarget: number;
  planShortfall: number;
  reserve: number;
  allocationGap: number;
  monthlyChange: number;
};
const catalogue = catalogueData as Omit<MarketplaceOption, "monthlyRequired" | "futureTarget" | "planShortfall" | "reserve" | "allocationGap" | "monthlyChange">[];
export default function Marketplace({
  plan,
  update,
  notify,
  navigate,
  token,
}: FeatureProps) {
  const [id, setId] = useState(plan.goals[0]?.id ?? ""),
    [condition, setCondition] = useState("Any"),
    [limit, setLimit] = useState(1000000),
    [matches, setMatches] = useState<MarketplaceOption[]>([]),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const goal = plan.goals.find((g) => g.id === id);
  useEffect(() => {
    if (!goal) return;
    if (!token) {
      setMatches(catalogue.filter((item) => item.category === goal.category && item.price <= limit && (condition === "Any" || item.condition === condition)).map((item) => {
        const changed = { ...goal, target: item.price, extras: item.extras };
        const candidate = { ...plan, goals: plan.goals.map((entry) => entry.id === id ? changed : entry) };
        const facts = summary(candidate);
        const row = allocation(candidate).find((entry) => entry.goal.id === id)!;
        return { ...item, monthlyRequired: required(changed), futureTarget: futureCost(changed), planShortfall: facts.shortfall,
          reserve: plan.profile.reserve, allocationGap: row.gap, monthlyChange: required(changed) - required(goal) };
      }).sort((a, b) => a.monthlyRequired - b.monthlyRequired));
      return;
    }
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      void api<MarketplaceOption[]>(
        `/tools/marketplace/${encodeURIComponent(id)}?limit=${Math.max(0, limit)}&condition=${encodeURIComponent(condition)}`,
        token,
      )
        .then(setMatches)
        .catch((e) => {
          setMatches([]);
          setError((e as Error).message);
        })
        .finally(() => setLoading(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [condition, goal, id, limit, token]);
  if (!goal) return <Empty action={() => navigate("goals:new")} />;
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
        {loading && <div className="notice">Calculating matches with your saved plan…</div>}
        {error && <div className="notice" role="alert">{error}</div>}
        {matches.map((p) => {
          const alt = { ...goal, target: p.price, extras: p.extras };
          const next = {
            ...plan,
            goals: plan.goals.map((g) => (g.id === id ? alt : g)),
          };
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
                  <strong>{money(p.futureTarget)}</strong>
                </div>
                <div className="data-row">
                  <span>Monthly requirement</span>
                  <strong>{money(p.monthlyRequired)}</strong>
                </div>
                <div className="data-row">
                  <span>Monthly requirement change</span>
                  <strong>{money(p.monthlyChange)}</strong>
                </div>
                <div className="data-row">
                  <span>Whole-plan funding gap</span>
                  <strong>{money(p.planShortfall)}</strong>
                </div>
                <p className="muted">
                  {p.monthlyChange < 0
                    ? "Less pressure on other goals."
                    : "Review the effect on other goals."}{" "}
                  {p.allocationGap < 1
                    ? "This option fits its priority allocation."
                    : "This option still needs a different timeline."}
                </p>
                <span className="pill success">
                  <ShieldCheck size={12} /> Reserve stays{" "}
                  {money(p.reserve)} / mo
                </span>
                <button
                  className="primary"
                  onClick={() => {
                    update({
                      ...next,
                      goals: next.goals.map((g) =>
                        g.id === id ? { ...g, name: p.name } : g,
                      ),
                    }, "SmartMatch alternative selected");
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
      {!loading && !error && !matches.length && (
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
