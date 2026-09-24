import { usePlanFacts } from "../FinancialContext";
import { CoachButton } from "../Coach";
import { AlertTriangle, Flag } from "lucide-react";
import { allocation, dateIn, progress, summary } from "../engine";
import { money } from "../types";
import { Empty, Panel, SectionTitle, type FeatureProps } from "../ui";
export default function LifeMap({
  plan,
  navigate,
  embedded = false,
}: FeatureProps & { embedded?: boolean }) {
  const { summary: s, allocations: rows } = usePlanFacts(plan);
  const max = Math.max(
    12,
    ...rows.map((r) => Math.min(r.eta ?? r.goal.months, r.goal.months * 2)),
    ...rows.map((r) => r.goal.months),
  );
  if (!rows.length) return <Empty action={() => navigate("goals:new")} />;
  return (
    <section id="life-map" className={embedded ? "embedded-life-map" : ""}>
      <SectionTitle
        eyebrow="SEE THE LIFE YOU'RE BUILDING"
        title="Your life map"
        description="A timeline shaped by your priorities, your capacity, and the choices you make."
        action={
          <button
            className="secondary"
            onClick={() => navigate(embedded ? "pathways" : "goals")}
          >
            {embedded ? "Explore pathways" : "Adjust priorities"}
          </button>
        }
      />
      {s.shortfall > 0 && (
        <div className="notice">
          <AlertTriangle size={18} />
          <span>
            Your goals currently need {money(s.required)} / month, with{" "}
            {money(s.capacity)} available. The {money(s.shortfall)} difference
            affects lower-priority goals.{" "}
            <button
              className="text-button"
              onClick={() => navigate("pathways")}
            >
              Explore another path →
            </button>
          </span>
        </div>
      )}
      <Panel>
        <SectionTitle
          title="From here to what's next"
          description="Priority-based contributions · editable price-change assumptions"
        />
        <CoachButton
          question="Explain the conflicts in my Life Map and which priorities cause them."
          label="Explain this conflict"
        />
        <div className="life-legend">
          <span>▰ Projected funding period</span>
          <span>┊ Your chosen deadline</span>
        </div>
        {rows.map((r) => (
          <div className="life-row" key={r.goal.id}>
            <div>
              <span className="eyebrow">PRIORITY {r.goal.priority}</span>
              <strong className="life-goal-name">{r.goal.name}</strong>
              <small>{money(r.amount)} / month allocated</small>
            </div>
            <div className="life-track">
              <span
                style={{
                  width: Math.min(100, ((r.eta ?? max) / max) * 100) + "%",
                }}
              >
                {r.eta === null ? "No fit yet" : r.eta + " mo"}
              </span>
              <i
                title={"Chosen deadline: " + dateIn(r.goal.months)}
                style={{
                  left: Math.min(99, (r.goal.months / max) * 100) + "%",
                }}
              />
            </div>
            <div>
              <strong style={{ fontSize: 12 }}>
                {r.eta === null ? "Needs a new path" : dateIn(r.eta)}
              </strong>
              <p className="muted">
                {r.gap > 1 ? "Capacity conflict" : "Within capacity"}
              </p>
            </div>
          </div>
        ))}
        <div className="chart-axis">
          <span>Today</span>
          <span>{dateIn(Math.round(max / 2))}</span>
          <span>{dateIn(max)}</span>
        </div>
        <p className="muted" style={{ marginTop: 22 }}>
          Projection keeps each goal's current monthly allocation constant; it
          does not automatically reassign money after another goal completes.
          Prices are recalculated at the projected date. A dashed marker shows
          your chosen deadline.
        </p>
      </Panel>
      <div className="two-col" style={{ marginTop: 24 }}>
        <Panel>
          <SectionTitle
            title="Where your monthly capacity goes"
            description="No double counting. Your top priority receives money first."
          />
          <div className="allocation-meter">
            {rows.map((r) => (
              <span
                key={r.goal.id}
                title={r.goal.name + ": " + money(r.amount)}
                style={{
                  width: (s.capacity ? (r.amount / s.capacity) * 100 : 0) + "%",
                }}
              />
            ))}
          </div>
          {rows.map((r) => (
            <div className="data-row" key={r.goal.id}>
              <span>{r.goal.name}</span>
              <strong>
                {money(r.amount)} <small>/ {money(r.need)}</small>
              </strong>
            </div>
          ))}
          <div className="data-row">
            <span>Unallocated capacity</span>
            <strong>
              {money(
                Math.max(
                  0,
                  s.capacity - rows.reduce((v, r) => v + r.amount, 0),
                ),
              )}
            </strong>
          </div>
        </Panel>
        <Panel>
          <SectionTitle
            title="Celebrate the small wins"
            description="Progress counts, wherever you're starting."
          />
          {rows.map((r) => {
            const pct = progress(r.goal);
            return (
              <div key={r.goal.id} style={{ marginBottom: 22 }}>
                <div className="data-row">
                  <span>{r.goal.name}</span>
                  <strong>{Math.round(pct)}%</strong>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    marginTop: 14,
                  }}
                >
                  {[25, 50, 75, 100].map((n) => (
                    <span
                      className={"pill " + (pct >= n ? "success" : "")}
                      key={n}
                    >
                      <Flag size={10} />
                      {n}% {pct >= n ? "✓" : ""}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </Panel>
      </div>
    </section>
  );
}
