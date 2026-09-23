import { useState } from "react";
import { ShieldCheck, RotateCcw } from "lucide-react";
import { capacity, expenses } from "../engine";
import { money, seed, type Profile as ProfileType } from "../types";
import { NumberField, Panel, SectionTitle, type FeatureProps } from "../ui";
export default function Profile({ plan, update, notify }: FeatureProps) {
  const [p, setP] = useState({ ...plan.profile }),
    [reset, setReset] = useState(false);
  const fields: [keyof ProfileType, string][] = [
    ["income", "Monthly take-home income"],
    ["living", "Daily living & discretionary spending"],
    ["commitments", "Rent, utilities & commitments"],
    ["mobility", "Transport & mobility"],
    ["wellbeing", "Health & wellbeing"],
    ["reserve", "Protected monthly reserve"],
  ];
  return (
    <>
      <SectionTitle
        eyebrow="A CLEARER STARTING POINT"
        title="Your monthly picture"
        description="Use a typical month. Everything is editable, and every rupee has a place."
      />
      <div className="two-col">
        <Panel>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update({ ...plan, profile: p });
              notify(
                "Financial profile saved. All goals have been recalculated.",
              );
            }}
          >
            <h3 style={{ marginBottom: 24 }}>Let's put the pieces together</h3>
            {fields.map(([key, label]) => (
              <NumberField
                key={key}
                label={label + " (Rs)"}
                value={p[key]}
                onChange={(v) => setP({ ...p, [key]: v })}
                hint={
                  key === "reserve"
                    ? "Money kept aside each month, separate from goal contributions."
                    : undefined
                }
              />
            ))}
            <button className="primary" type="submit">
              Save financial profile
            </button>
          </form>
        </Panel>
        <div className="stack">
          <Panel>
            <span className="eyebrow">LIVE PREVIEW</span>
            <div className="big-stat">{money(capacity(p))}</div>
            <p className="muted">Available for your goals each month</p>
            <div className="data-row">
              <span>Monthly income</span>
              <strong>{money(p.income)}</strong>
            </div>
            <div className="data-row">
              <span>Monthly expenses</span>
              <strong>− {money(expenses(p))}</strong>
            </div>
            <div className="data-row">
              <span>Protected reserve</span>
              <strong>− {money(p.reserve)}</strong>
            </div>
            <div className="data-row">
              <span>Goal capacity</span>
              <strong>{money(capacity(p))}</strong>
            </div>
            {p.income < expenses(p) + p.reserve && (
              <div className="notice">
                Your expenses and chosen reserve exceed income by{" "}
                {money(expenses(p) + p.reserve - p.income)}. Goal allocations
                pause at zero; consider reviewing your profile.
              </div>
            )}
          </Panel>
          <div className="notice green">
            <ShieldCheck size={19} />
            <span>
              Your reserve is protected before goals receive money. This is a
              monthly allocation, not a claim about your existing emergency-fund
              balance.
            </span>
          </div>
          <Panel>
            <h3>Start fresh, any time</h3>
            <p className="muted" style={{ margin: "12px 0 20px" }}>
              The starter plan uses synthetic figures in Mauritian rupees (MUR).
              Restore it to rehearse the demo again.
            </p>
            {reset ? (
              <div className="inline-actions">
                <button
                  className="secondary"
                  onClick={() => {
                    update(structuredClone(seed));
                    setP({ ...seed.profile });
                    setReset(false);
                    notify("Sample plan restored.");
                  }}
                >
                  Confirm reset
                </button>
                <button className="text-button" onClick={() => setReset(false)}>
                  Keep my plan
                </button>
              </div>
            ) : (
              <button className="text-button" onClick={() => setReset(true)}>
                <RotateCcw size={14} /> Restore sample plan
              </button>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
