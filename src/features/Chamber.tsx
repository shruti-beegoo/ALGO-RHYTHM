import { useState } from "react";
import {
  Coffee,
  Building2,
  Car,
  Heart,
  ShieldCheck,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { expenses, summary } from "../engine";
import { money } from "../types";
import { Panel, SectionTitle, type FeatureProps } from "../ui";
export default function Chamber({
  plan,
  update,
  notify,
  navigate,
}: FeatureProps) {
  const [ran, setRan] = useState(false),
    [question, setQuestion] = useState(""),
    [answer, setAnswer] = useState(""),
    [simulate, setSimulate] = useState(false);
  const p = plan.profile,
    s = summary(plan),
    saving = Math.round(p.living * 0.1),
    scenario = { ...plan, profile: { ...p, living: p.living - saving } },
    after = summary(scenario);
  const ask = (q: string) => {
    setQuestion(q);
    const text = q.toLowerCase();
    setAnswer(
      text.includes("reserve") || text.includes("buffer")
        ? "Your selected monthly reserve is " +
            money(p.reserve) +
            ". It is deducted before allocating money to goals. This is separate from the savings already assigned to each goal."
        : text.includes("priorit")
          ? "Your goals receive money in your chosen priority order. Change that order in My goals to see which dates and funding gaps move. Trustline does not decide what should matter most to you."
          : text.includes("price") || text.includes("inflation")
            ? "Future targets use (sticker price + ownership allowance) × (1 + annual price change) ^ (months / 12). Your annual rates are editable scenarios, not predictions. No investment return is assumed."
            : text.includes("gap") ||
                text.includes("plan") ||
                text.includes("afford")
              ? "Your income is " +
                money(p.income) +
                " and expenses total " +
                money(expenses(p)) +
                ". After protecting " +
                money(p.reserve) +
                ", your monthly goal capacity is " +
                money(s.capacity) +
                ". Your goals need " +
                money(s.required) +
                ", leaving a funding gap of " +
                money(s.shortfall) +
                ". Explore a longer timeline or alternative target before changing your reserve."
              : "This local coach can explain your plan, funding gap, priorities, reserve and price assumptions. Choose a topic below. It is a rule-based demo, not a connected language model.",
    );
  };
  const agents = [
    {
      name: "Daily living",
      Icon: Coffee,
      total: p.living,
      text:
        "Your daily living budget is " +
        money(p.living) +
        ". A voluntary 10% reduction would release " +
        money(saving) +
        " per month. No transaction-level patterns are inferred from this total.",
    },
    {
      name: "Commitments",
      Icon: Building2,
      total: p.commitments,
      text:
        "Fixed commitments total " +
        money(p.commitments) +
        ". Check renewal dates and optional subscriptions before considering changes to essential bills.",
    },
    {
      name: "Mobility",
      Icon: Car,
      total: p.mobility,
      text:
        "Transport totals " +
        money(p.mobility) +
        ". Compare possible routes and running costs, but preserve the travel you need for work and daily life.",
    },
    {
      name: "Wellbeing",
      Icon: Heart,
      total: p.wellbeing,
      text:
        "Wellbeing expenses total " +
        money(p.wellbeing) +
        ". This category is excluded from the proposed savings scenario; health needs should not be treated as discretionary.",
    },
    {
      name: "Goals & safety",
      Icon: ShieldCheck,
      total: s.capacity,
      text:
        "The engine allocates from " +
        money(s.capacity) +
        " per month after protecting your reserve. " +
        (s.shortfall > 0
          ? "The combined requirement exceeds this by " +
            money(s.shortfall) +
            "."
          : "Your combined goal requirements fit this capacity."),
    },
  ];
  return (
    <>
      <SectionTitle
        eyebrow="A LITTLE CLARITY GOES A LONG WAY"
        title="Meet your AI Chamber"
        description="Five perspectives on your monthly picture. One plan that stays yours."
        action={
          <button className="primary" onClick={() => setRan(true)}>
            <Sparkles size={15} />
            {ran ? "Refresh analysis" : "Analyse my month"}
          </button>
        }
      />
      <div className="notice">
        <Sparkles size={18} />
        <span>
          Local explanation demo. Specialist findings and coach replies use
          coded templates over verified calculations. No AI provider, bank feed,
          transaction history, or external service is connected.
        </span>
      </div>
      {!ran ? (
        <Panel>
          <div className="empty">
            <Sparkles size={36} />
            <h3>A round table for your finances</h3>
            <p>
              Bring together daily living, commitments, mobility, wellbeing, and
              goal capacity.
            </p>
            <button className="primary" onClick={() => setRan(true)}>
              Analyse my month <ArrowRight size={16} />
            </button>
          </div>
        </Panel>
      ) : (
        <>
          <div className="three-col">
            {agents.map((a) => (
              <Panel className="agent-card" key={a.name}>
                <span className="eyebrow">SPECIALIST PERSPECTIVE</span>
                <h3>
                  <a.Icon size={17} />
                  {a.name}
                </h3>
                <div className="big-stat" style={{ fontSize: 26 }}>
                  {money(a.total)}
                </div>
                <div className="expense-bar">
                  <span
                    style={{
                      width:
                        Math.min(100, (a.total / Math.max(1, p.income)) * 100) +
                        "%",
                    }}
                  />
                </div>
                <p>{a.text}</p>
              </Panel>
            ))}
          </div>
          <Panel>
            <SectionTitle
              eyebrow="CHAMBER SYNTHESIS"
              title={
                s.shortfall > 0
                  ? "Give your plan a little more room"
                  : "Your goals have room to grow"
              }
            />
            <p className="muted">
              You bring in {money(p.income)}, spend {money(expenses(p))}, and
              protect {money(p.reserve)} each month. That leaves{" "}
              {money(s.capacity)} for goals.{" "}
              {s.shortfall > 0
                ? "Your current deadlines need an additional " +
                  money(s.shortfall) +
                  " per month. A smaller target or more time may help."
                : "Your current goal requirements fit within that capacity."}{" "}
              One optional experiment is a 10% change to daily living. Your
              wellbeing budget stays intact.
            </p>
            <button
              className="secondary"
              style={{ marginTop: 20 }}
              onClick={() => setSimulate(true)}
            >
              Simulate this: daily living −10%
            </button>
            {simulate && (
              <div className="result-highlight">
                <h3>{money(after.capacity)} available per month</h3>
                <p style={{ margin: "10px 0" }}>
                  Funding gap changes from {money(s.shortfall)} to{" "}
                  {money(after.shortfall)}. Your reserve remains{" "}
                  {money(p.reserve)}. Daily living changes from{" "}
                  {money(p.living)} to {money(scenario.profile.living)}.
                </p>
                <div className="inline-actions">
                  <button
                    className="primary"
                    onClick={() => {
                      update(scenario);
                      setSimulate(false);
                      notify("Your chosen spending scenario has been applied.");
                      navigate("life-map");
                    }}
                  >
                    Apply this change
                  </button>
                  <button
                    className="secondary"
                    onClick={() => setSimulate(false)}
                  >
                    Keep my current plan
                  </button>
                </div>
              </div>
            )}
          </Panel>
        </>
      )}
      <Panel>
        <SectionTitle
          title="Explain my plan"
          description="Ask about the figures behind your choices."
        />
        <div className="inline-actions">
          {[
            "Explain my funding gap",
            "How is my reserve protected?",
            "How do priorities work?",
            "Explain price assumptions",
          ].map((q) => (
            <button className="secondary" key={q} onClick={() => ask(q)}>
              {q}
            </button>
          ))}
        </div>
        <form
          className="chat-question"
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
        >
          <input
            className="text-input"
            aria-label="Question for the local coach"
            required
            maxLength={300}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about your plan, reserve, or priorities…"
          />
          <button className="primary">
            Ask coach <ArrowRight size={15} />
          </button>
        </form>
        {answer && (
          <div className="chat-answer" role="status">
            {answer}
          </div>
        )}
      </Panel>
    </>
  );
}
