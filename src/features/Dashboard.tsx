import { usePlanFacts } from "../FinancialContext";
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  CircleHelp,
  Check,
} from "lucide-react";
import { allocation, dateIn, progress, summary } from "../engine";
import { money } from "../types";
import { GoalIcon, Panel, type FeatureProps } from "../ui";
import BankingSummaryCard from "./BankingSummaryCard";
export default function Dashboard({ plan, navigate, workspaceToken }: FeatureProps & { workspaceToken?: string | null }) {
  const { summary: s, allocations: rows } = usePlanFacts(plan);
  return (
    <>
      <div className="welcome">
        <div>
          <span className="eyebrow">SMALL STEPS. BIG POSSIBILITIES.</span>
          <h1>
            Your future is taking shape<span>.</span>
          </h1>
          <p>A little clarity today. A little closer to the life you want.</p>
        </div>
        <button className="primary" onClick={() => navigate("goals:new")}>
          <Plus size={17} /> New goal
        </button>
      </div>
      <div className="hero-grid">
        <section className="vision-card">
          <div className="hero-copy">
            <span className="pill light">
              <span className="live-dot" /> YOUR LIFE, ON YOUR TERMS
            </span>
            <h2>
              Good things
              <br />
              start with a plan.
            </h2>
            <p>
              Make room for the moments that matter.
              <br />
              We'll help you find your way there.
            </p>
            <button onClick={() => navigate("life-map")}>
              Explore your life map <ArrowUpRight size={17} />
            </button>
          </div>
          <div className="landscape" aria-hidden="true">
            <div className="sun" />
            <div className="hill h-back" />
            <div className="hill h-mid" />
            <div className="hill h-front" />
            <svg viewBox="0 0 400 280">
              <path
                d="M180 300 C 380 210, 120 190, 258 120 S 280 80, 283 53"
                fill="none"
                stroke="#e5d6ae"
                strokeWidth="20"
              />
              <path
                d="M180 300 C 380 210, 120 190, 258 120 S 280 80, 283 53"
                fill="none"
                stroke="#fff7df"
                strokeWidth="2"
                strokeDasharray="6 8"
              />
              <path
                d="M283 53 L283 17 L310 24 L283 33"
                fill="#f7d883"
                stroke="#f7d883"
                strokeWidth="3"
              />
            </svg>
            <div className="floating-label">
              <Check size={13} /> One step closer
            </div>
          </div>
        </section>
        <Panel className="health-card">
          <div className="card-top">
            <span className="eyebrow">YOUR MONTHLY PICTURE</span>
            <Wallet size={18} />
          </div>
          <div className="big-money">
            {money(s.capacity)}
            <span>/ month</span>
          </div>
          <p>Available to put towards your goals</p>
          <div className="capacity-bar">
            <span
              style={{
                width:
                  Math.min(
                    100,
                    (s.capacity / Math.max(1, plan.profile.income)) * 100,
                  ) + "%",
              }}
            />
          </div>
          <div className="health-row">
            <span>
              <i className="dot green" /> Monthly income
            </span>
            <strong>{money(plan.profile.income)}</strong>
          </div>
          <div className="health-row">
            <span>
              <ShieldCheck size={14} /> Protected each month
            </span>
            <strong>{money(plan.profile.reserve)}</strong>
          </div>
          <button className="text-button" onClick={() => navigate("profile")}>
            View financial profile <ArrowRight size={15} />
          </button>
        </Panel>
      </div>
      <BankingSummaryCard navigate={navigate} workspaceToken={workspaceToken} />
      <div className="metrics">
        <Panel>
          <div className="metric-icon sage">
            <Wallet />
          </div>
          <div>
            <span>Total saved for goals</span>
            <strong>{money(s.saved)}</strong>
            <small>Every contribution counts</small>
          </div>
        </Panel>
        <Panel>
          <div className="metric-icon peach">
            <TrendingUp />
          </div>
          <div>
            <span>Dreams in motion</span>
            <strong>
              {plan.goals.length.toString().padStart(2, "0")}{" "}
              <em>active goals</em>
            </strong>
            <small>Your priorities. Your pace.</small>
          </div>
        </Panel>
        <Panel>
          <div className="metric-icon lavender">
            <ShieldCheck />
          </div>
          <div>
            <span>Plan balance</span>
            <strong>
              {s.shortfall > 0 ? "Needs a little care" : "Looking good"}
              <CircleHelp size={15} />
            </strong>
            <small>
              {s.shortfall > 0
                ? money(s.shortfall) + " / mo to resolve"
                : "Your goals fit your monthly capacity"}
            </small>
          </div>
        </Panel>
      </div>
      <div className="section-title">
        <div>
          <h2>The things you're working towards</h2>
          <p>More than numbers. These are your next chapters.</p>
        </div>
        <button className="text-button" onClick={() => navigate("goals")}>
          All goals <ArrowRight size={16} />
        </button>
      </div>
      <div className="goal-grid">
        {plan.goals.slice(0, 3).map((g) => {
          const row = rows.find((r) => r.goal.id === g.id)!;
          return (
            <button
              className={"goal-card " + g.category.toLowerCase()}
              key={g.id}
              onClick={() => navigate("goals")}
            >
              <div className="goal-card-top">
                <span className="goal-icon">
                  <GoalIcon category={g.category} />
                </span>
                <span className={"pill " + (row.gap < 1 ? "success" : "warm")}>
                  {row.gap < 1 ? "On track" : "Let’s find a way"}
                </span>
              </div>
              <span className="eyebrow">
                {g.category} · PRIORITY {g.priority}
              </span>
              <h3>{g.name}</h3>
              <div className="goal-savings">
                <strong>{money(g.saved)}</strong>
                <span>of {money(g.target)}</span>
              </div>
              <div className="progress-track">
                <span style={{ width: progress(g) + "%" }} />
              </div>
              <div className="goal-footer">
                <span>{Math.round(progress(g))}% of planning target</span>
                <span>{dateIn(g.months)}</span>
              </div>
            </button>
          );
        })}
        <button className="add-goal-card" onClick={() => navigate("goals:new")}>
          <Plus size={23} />
          <span>Make space for another dream</span>
        </button>
      </div>
      <div className="bottom-grid">
        <Panel>
          <div className="section-title compact">
            <div>
              <span className="eyebrow">THE BIGGER PICTURE</span>
              <h2>A glimpse of your life map</h2>
            </div>
            <button
              className="icon-button"
              aria-label="Open life map"
              onClick={() => navigate("life-map")}
            >
              <ArrowUpRight size={19} />
            </button>
          </div>
          <div className="mini-timeline">
            <div className="timeline-rule" />
            <div className="mini-node">
              <span className="node now" />
              <small>TODAY</small>
              <strong>The journey starts</strong>
              <p>You're already on your way</p>
            </div>
            {[...plan.goals]
              .sort((a, b) => a.months - b.months)
              .slice(0, 3)
              .map((g) => (
                <div className="mini-node" key={g.id}>
                  <span className="node">
                    <GoalIcon category={g.category} />
                  </span>
                  <small>{dateIn(g.months)}</small>
                  <strong>{g.name}</strong>
                  <p>{g.category}</p>
                </div>
              ))}
          </div>
        </Panel>
        <section className="insight-card">
          <span className="eyebrow">
            <Sparkles size={15} /> A LITTLE PERSPECTIVE
          </span>
          <h3>
            {s.shortfall > 0
              ? "Your dreams fit. Your timeline may need room."
              : "A stronger future, one small step at a time."}
          </h3>
          <p>
            {s.shortfall > 0
              ? "A few goals are sharing the same monthly rupees. Explore a different path without giving up what matters."
              : "Explore how a small monthly change could bring a goal a little closer."}
          </p>
          <button className="text-button" onClick={() => navigate("pathways")}>
            Explore my options <ArrowRight size={16} />
          </button>
          <small>Calculated insights · You're always in control</small>
        </section>
      </div>
    </>
  );
}
