import { useState, type CSSProperties } from "react";
import { Sprout, Heart, Wallet, PiggyBank } from "lucide-react";
import { completion } from "../engine";
import { money, type Goal } from "../types";
import { NumberField, Panel, SectionTitle } from "../ui";
export default function Kids() {
  const [name, setName] = useState("My new bicycle"),
    [target, setTarget] = useState(6000),
    [saved, setSaved] = useState(1500),
    [allowance, setAllowance] = useState(300),
    [savePct, setSavePct] = useState(60),
    [sharePct, setSharePct] = useState(10);
  const weeklySave = (allowance * savePct) / 100,
    weeklyShare = (allowance * sharePct) / 100,
    weeklySpend = Math.max(0, allowance - weeklySave - weeklyShare);
  const goal: Goal = {
    id: "kids",
    name,
    category: "Other",
    target,
    saved,
    months: 12,
    priority: 1,
    extras: 0,
    annualRate: 0,
  };
  const months = completion(goal, (weeklySave * 52) / 12);
  return (
    <>
      <SectionTitle
        eyebrow="LITTLE SAVERS. BIG DREAMS."
        title="Every little bit gets you closer"
        description="A playful practice space for pocket money. Separate from your main plan."
      />
      <div className="notice green">
        <Sprout size={18} /> No account or personal details needed. This
        practice goal stays only while this screen is open.
      </div>
      <div className="two-col">
        <Panel>
          <h3 style={{ marginBottom: 24 }}>What would you love to save for?</h3>
          <label className="field">
            <span>My dream</span>
            <input
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <NumberField
            label="It costs (Rs)"
            min={1}
            value={target}
            onChange={(v) => setTarget(Math.max(1, v))}
          />
          <NumberField
            label="I've already saved (Rs)"
            value={saved}
            onChange={(v) => setSaved(Math.max(0, v))}
          />
          <NumberField
            label="My weekly pocket money (Rs)"
            value={allowance}
            onChange={(v) => setAllowance(Math.max(0, v))}
          />
          <div className="range-label">
            <span>Save for my dream</span>
            <strong>{savePct}%</strong>
          </div>
          <input
            aria-label="Percentage to save"
            type="range"
            min={0}
            max={100 - sharePct}
            step={5}
            value={savePct}
            onChange={(e) => setSavePct(+e.target.value)}
          />
          <div className="range-label">
            <span>Share with others</span>
            <strong>{sharePct}%</strong>
          </div>
          <input
            aria-label="Percentage to share"
            type="range"
            min={0}
            max={100 - savePct}
            step={5}
            value={sharePct}
            onChange={(e) => setSharePct(+e.target.value)}
          />
        </Panel>
        <Panel>
          <span className="eyebrow" style={{ justifyContent: "center" }}>
            MY DREAM JAR
          </span>
          <h2 style={{ textAlign: "center", marginTop: 12 }}>
            {name || "My next adventure"}
          </h2>
          <div
            className="kids-jar"
            style={
              {
                "--fill":
                  Math.min(100, (saved / Math.max(1, target)) * 100) + "%",
              } as CSSProperties
            }
          >
            <strong>
              {Math.min(100, Math.round((saved / Math.max(1, target)) * 100))}%
            </strong>
          </div>
          <div
            className="checkpoints"
            style={{ gridTemplateColumns: "repeat(3,1fr)" }}
          >
            {[
              [PiggyBank, "Save", weeklySave],
              [Wallet, "Spend", weeklySpend],
              [Heart, "Share", weeklyShare],
            ].map(([Icon, label, value]) => {
              const I = Icon as typeof Sprout;
              return (
                <div className="checkpoint" key={label as string}>
                  <I size={20} />
                  <small style={{ display: "block", marginTop: 8 }}>
                    {label as string}
                  </small>
                  <strong style={{ fontSize: 15 }}>
                    {money(value as number)}
                  </strong>
                  <small>each week</small>
                </div>
              );
            })}
          </div>
          <div className="chat-answer">
            {saved >= target
              ? "You filled your dream jar! Time to celebrate your patience."
              : months === null
                ? "Even a small amount saved regularly is a start. Move a little pocket money to Save to find a path."
                : "Keep saving " +
                  money(weeklySave) +
                  " a week and you could get there in about " +
                  months +
                  " months. Every little step counts!"}
          </div>
          <p className="muted" style={{ marginTop: 18 }}>
            Uses the same goal engine. Weekly pocket money is converted using 52
            weeks ÷ 12 months. No price growth or interest is assumed.
          </p>
        </Panel>
      </div>
    </>
  );
}
