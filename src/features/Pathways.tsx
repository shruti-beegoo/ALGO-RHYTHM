import { useState } from "react";
import { ShieldCheck, Scale, Zap, ArrowRight } from "lucide-react";
import {
  allocation,
  capacity,
  completion,
  dateIn,
  futureCost,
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
export default function Pathways({
  plan,
  update,
  notify,
  navigate,
}: FeatureProps) {
  const [extra, setExtra] = useState(2000);
  if (!plan.goals.length) return <Empty action={() => navigate("goals:new")} />;
  const validExtra =
    Number.isFinite(extra) && extra >= 0 && extra <= plan.profile.living;
  const make = (kind: string) => {
    const p = {
      ...plan,
      profile: {
        ...plan.profile,
        living:
          kind === "Fast" ? plan.profile.living - extra : plan.profile.living,
      },
    };
    const cap = capacity(p.profile) * (kind === "Safe" ? 0.8 : 1);
    const total = summary(p).required;
    const rows = plan.goals.map((g) => {
      const share = total
        ? (cap * (Math.max(0, futureCost(g) - g.saved) / g.months)) / total
        : 0;
      return { g, amount: share, months: completion(g, share, 1) };
    });
    return {
      p,
      rows,
      cap,
      valid:
        rows.every((r) => r.months !== null) && (kind !== "Fast" || validExtra),
    };
  };
  return (
    <>
      <SectionTitle
        eyebrow="THERE'S MORE THAN ONE WAY FORWARD"
        title="Choose a path that feels like you"
        description="Compare clear trade-offs. We protect your reserve in every pathway."
      />
      <div className="notice green">
        <ShieldCheck size={18} />
        <span>
          These paths split capacity in proportion to each goal's current
          requirement, then find a feasible date for every goal. Applying a path
          updates all deadlines; it never changes your priorities or saved
          balances.
        </span>
      </div>
      <div className="three-col">
        {[
          [
            "Safe",
            ShieldCheck,
            "Leave a little breathing room. Use 80% of your available capacity, keeping an extra 20% unallocated.",
          ],
          [
            "Balanced",
            Scale,
            "Use your available capacity and give each goal a realistic timeline. Your protected reserve stays intact.",
          ],
          [
            "Fast",
            Zap,
            "Explore a user-chosen reduction in daily living spending. Only apply if that change works for you.",
          ],
        ].map(([name, Icon, desc]) => {
          const kind = name as string;
          const I = Icon as typeof ShieldCheck;
          const path = make(kind);
          return (
            <Panel
              className={
                "path-card " + (kind === "Balanced" ? "recommended" : "")
              }
              key={kind}
            >
              <div className="card-top">
                <I size={24} />
                <span className="pill success">
                  {kind === "Balanced"
                    ? "A starting point"
                    : kind === "Safe"
                      ? "More flexibility"
                      : "More commitment"}
                </span>
              </div>
              <h2>{kind}</h2>
              <p>{desc as string}</p>
              <div className="big-stat">
                {money(path.cap)}
                <small> / month</small>
              </div>
              {kind === "Fast" && (
                <NumberField
                  label="Reduce daily living by (Rs / month)"
                  value={extra}
                  max={plan.profile.living}
                  onChange={setExtra}
                />
              )}
              <div>
                {path.rows.map((r) => (
                  <div className="data-row" key={r.g.id}>
                    <span>{r.g.name}</span>
                    <strong>
                      {r.months === null
                        ? "No feasible date"
                        : dateIn(r.months)}
                    </strong>
                  </div>
                ))}
              </div>
              <small>
                Reserve: {money(plan.profile.reserve)} / month · no investment
                return assumed
              </small>
              <button
                className={kind === "Balanced" ? "primary" : "secondary"}
                disabled={!path.valid}
                onClick={() => {
                  update({
                    ...path.p,
                    goals: path.rows.map((r) => ({
                      ...r.g,
                      months: Math.max(1, r.months!),
                    })),
                  });
                  notify(
                    kind +
                      " path applied. Deadlines and allocations have been recalculated.",
                  );
                  navigate("life-map");
                }}
              >
                Choose {kind.toLowerCase()} path <ArrowRight size={14} />
              </button>
              {!path.valid && (
                <small>
                  Try a lower target or different price assumption; this path
                  cannot fund every goal within 50 years.
                </small>
              )}
            </Panel>
          );
        })}
      </div>
      <Panel className="">
        <SectionTitle
          title="Give a goal another way forward"
          description="A smaller target can keep a meaningful goal on its original timeline."
        />
        <div className="three-col">
          {allocation(plan)
            .filter((r) => r.gap > 1)
            .map((r) => {
              const affordable = Math.max(
                0,
                (r.goal.saved + r.amount * r.goal.months) /
                  Math.pow(1 + r.goal.annualRate / 100, r.goal.months / 12) -
                  r.goal.extras,
              );
              return (
                <div key={r.goal.id}>
                  <h3>{r.goal.name}</h3>
                  <p className="muted" style={{ margin: "12px 0" }}>
                    With its current allocation of {money(r.amount)} / month, a
                    sticker-price target up to {money(affordable)} fits the
                    chosen deadline and price assumption.
                  </p>
                  <button
                    className="secondary"
                    disabled={affordable < 1}
                    onClick={() => {
                      update({
                        ...plan,
                        goals: plan.goals.map((g) =>
                          g.id === r.goal.id
                            ? { ...g, target: Math.floor(affordable) }
                            : g,
                        ),
                      });
                      notify(
                        "Smaller target applied. Your other goals and reserve are unchanged.",
                      );
                    }}
                  >
                    Use affordable target
                  </button>
                </div>
              );
            })}
          {!allocation(plan).some((r) => r.gap > 1) && (
            <p className="muted">
              All goals currently fit. You can still explore alternatives in
              SmartMatch.
            </p>
          )}
        </div>
      </Panel>
    </>
  );
}
