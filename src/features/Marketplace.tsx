import { usePlanFacts } from "../FinancialContext";
import { CoachButton } from "../Coach";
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
const catalogue: {
  id: string;
  name: string;
  category: Category;
  price: number;
  extras: number;
  condition: string;
  detail: string;
}[] = [
  {
    id: "t1",
    name: "Japan, the slow-travel way",
    category: "Travel",
    price: 125000,
    extras: 12000,
    condition: "Standard",
    detail:
      "7 nights, economy flights and a modest stay. Shorter trip; more room in your plan.",
  },
  {
    id: "t2",
    name: "A week in Bali",
    category: "Travel",
    price: 85000,
    extras: 10000,
    condition: "Standard",
    detail:
      "A different destination with flights and a simple stay. Activities are extra.",
  },
  {
    id: "t3",
    name: "Reunion island escape",
    category: "Travel",
    price: 48000,
    extras: 7000,
    condition: "Standard",
    detail:
      "A nearby 4-night break. Less travel time and a smaller planning target.",
  },
  {
    id: "v1",
    name: "Compact electric hatchback",
    category: "Vehicle",
    price: 520000,
    extras: 35000,
    condition: "Pre-owned",
    detail:
      "Pre-owned electric hatchback. Smaller car; budget separately for charging access.",
  },
  {
    id: "v2",
    name: "City hybrid hatchback",
    category: "Vehicle",
    price: 420000,
    extras: 45000,
    condition: "Pre-owned",
    detail:
      "A used hybrid alternative. Higher running allowance, lower upfront target.",
  },
  {
    id: "v3",
    name: "Compact petrol city car",
    category: "Vehicle",
    price: 360000,
    extras: 65000,
    condition: "Pre-owned",
    detail:
      "Entry-level used car with a higher fuel and maintenance allowance.",
  },
  {
    id: "e1",
    name: "Part-time professional certificate",
    category: "Education",
    price: 65000,
    extras: 5000,
    condition: "Standard",
    detail:
      "A shorter accredited-course scenario. Check recognition before choosing a real course.",
  },
  {
    id: "e2",
    name: "Flexible online programme",
    category: "Education",
    price: 38000,
    extras: 3000,
    condition: "Standard",
    detail:
      "Self-paced learning; does not include in-person teaching or campus access.",
  },
  {
    id: "h1",
    name: "A smaller home deposit",
    category: "Home",
    price: 400000,
    extras: 30000,
    condition: "Standard",
    detail:
      "Illustrative deposit scenario only. The full home purchase and mortgage are excluded.",
  },
  {
    id: "h2",
    name: "A modest renovation",
    category: "Home",
    price: 150000,
    extras: 20000,
    condition: "Standard",
    detail:
      "Improve your existing space. Scope and labour are illustrative assumptions.",
  },
  {
    id: "l1",
    name: "Everyday work laptop",
    category: "Technology",
    price: 38000,
    extras: 2000,
    condition: "New",
    detail: "Mid-range laptop scenario for everyday study and work.",
  },
  {
    id: "l2",
    name: "Refurbished work laptop",
    category: "Technology",
    price: 23000,
    extras: 3000,
    condition: "Refurbished",
    detail:
      "Lower initial cost with a repair allowance. Check battery and warranty in a real purchase.",
  },
  {
    id: "o1",
    name: "A smaller version of your goal",
    category: "Other",
    price: 25000,
    extras: 2500,
    condition: "Standard",
    detail:
      "An illustrative lower-cost option. Confirm it still meets the purpose of your goal.",
  },
];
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
