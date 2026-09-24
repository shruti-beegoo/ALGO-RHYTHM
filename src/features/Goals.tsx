import { usePlanFacts } from "../FinancialContext";
import { CoachButton } from "../Coach";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Camera,
  Pencil,
  Plus,
  Trash2,
  X,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { dateIn, futureCost, required } from "../engine";
import { money, type Category, type Goal } from "../types";
import { Empty, GoalIcon, NumberField, type FeatureProps } from "../ui";
import GoalCard from "./GoalCard";
import LifeMap from "./LifeMap";
import BankingSummaryCard from "./BankingSummaryCard";
export default function Goals({
  plan,
  workspaceToken,
  update,
  notify,
  navigate,
  autoBalance,
  create = false,
}: FeatureProps & { create?: boolean; autoBalance?: () => Promise<void>; workspaceToken?: string | null }) {
  const facts = usePlanFacts(plan);
  const forGoal = (g: Goal) =>
    facts.allocations.find((r) => r.goal.id === g.id)!;
  const [editing, setEditing] = useState<Goal | null>(null),
    [deleting, setDeleting] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const newGoal = () => {
    if (plan.goals.length >= 30) {
      notify("You can keep up to 30 goals in this demo.");
      return;
    }
    setEditing({
      id: crypto.randomUUID(),
      name: "",
      category: "Travel",
      target: 100000,
      saved: 0,
      months: 12,
      priority: Math.min(30, plan.goals.length + 1),
      annualRate: 3,
      extras: 0,
    });
  };
  useEffect(() => {
    if (create) {
      newGoal();
      navigate("goals");
    }
  }, [create]);
  useEffect(() => {
    if (!editing) return;
    const before = document.activeElement as HTMLElement;
    dialogRef.current?.querySelector("input")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditing(null);
      if (e.key === "Tab") {
        const items = dialogRef.current?.querySelectorAll<HTMLElement>(
          "button,input,select",
        );
        if (!items?.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      before?.focus();
    };
  }, [!!editing]);
  const field = (key: keyof Goal, v: string | number) =>
    setEditing((g) => (g ? { ...g, [key]: v } : g));
  const reorder = (id: string, dir: number) => {
    const sorted = [...plan.goals].sort((a, b) => a.priority - b.priority);
    const i = sorted.findIndex((g) => g.id === id);
    if (i + dir < 0 || i + dir >= sorted.length) return;
    [sorted[i], sorted[i + dir]] = [sorted[i + dir], sorted[i]];
    update(
      {
        ...plan,
        goals: sorted.map((g, j) => ({ ...g, priority: j + 1 })),
      },
      "Goal priorities reordered",
    );
    notify(
      "Priorities updated. Your allocation and Life Map have been recalculated.",
    );
  };
  return (
    <div className="goals-page">
      <div className="goals-page-header">
        <div>
          <span className="eyebrow">DREAM IT. MAKE ROOM FOR IT.</span>
          <h2>My goals</h2>
          <p>
            You decide what matters most. Your financial engine adjusts the
            path.
          </p>
        </div>
        <div className="goals-header-actions">
          <button
            className="secondary goal-import-button"
            onClick={() => navigate("capture")}
          >
            <Camera size={16} /> Import Goal Screenshot
          </button>
          <button
            className="primary"
            onClick={newGoal}
            disabled={plan.goals.length >= 30}
          >
            <Plus size={16} /> New goal
          </button>
        </div>
      </div>
      <section
        className="goals-capacity-banner"
        aria-label="Financial capacity overview"
      >
        <div className="capacity-main">
          <span className="capacity-icon">
            <Sparkles />
          </span>
          <div>
            <small>Available monthly surplus</small>
            <strong>
              {money(facts.summary.capacity)}
              <em>/mo</em>
            </strong>
          </div>
        </div>
        <div className="capacity-stat">
          <small>Total required contributions</small>
          <strong>
            {money(facts.summary.required)}
            <em>/mo</em>
          </strong>
        </div>
        {facts.summary.shortfall > 0 ? (
          <span className="capacity-deficit">
            <AlertTriangle size={15} /> Capacity Deficit: -
            {money(facts.summary.shortfall)}/mo
          </span>
        ) : (
          <span className="capacity-deficit healthy">
            <ShieldCheck size={15} /> Goals fit your capacity
          </span>
        )}
        <span className="safety-buffer">
          <ShieldCheck size={15} /> Safety Buffer: {money(plan.profile.reserve)}{" "}
          Protected
        </span>
        <button
          className="capacity-balance-button"
          onClick={() => void autoBalance?.()}
          disabled={!autoBalance}
        >
          Auto-Balance Priorities
        </button>
      </section>
      <BankingSummaryCard navigate={navigate} workspaceToken={workspaceToken} />
      <div className="goals-priority-note">
        <ShieldCheck size={17} />
        <span>
          Priority 1 receives savings first. Move goals up or down to
          recalculate the plan. Your protected safety buffer remains untouched.
        </span>
      </div>
      {!plan.goals.length ? (
        <Empty action={newGoal} />
      ) : (
        <div className="enhanced-goals-grid">
          {[...plan.goals]
            .sort((a, b) => a.priority - b.priority)
            .map((g, i) => (
              <div className="goal-card-slot" key={g.id}>
                <GoalCard
                  goal={g}
                  facts={forGoal(g)}
                  index={i}
                  total={plan.goals.length}
                  deleting={deleting === g.id}
                  onEdit={() => setEditing({ ...g })}
                  onDelete={() => setDeleting(g.id)}
                  onCancelDelete={() => setDeleting(null)}
                  onConfirmDelete={() => {
                    update(
                      {
                        ...plan,
                        goals: plan.goals
                          .filter((x) => x.id !== g.id)
                          .sort((a, b) => a.priority - b.priority)
                          .map((x, j) => ({ ...x, priority: j + 1 })),
                      },
                      `Goal deleted: ${g.name}`,
                    );
                    setDeleting(null);
                    notify("Goal removed from this plan.");
                  }}
                  onReorder={(direction) => reorder(g.id, direction)}
                  onNavigate={navigate}
                />
                {false && (
                  <article
                    className={"goal-card " + g.category.toLowerCase()}
                    key={g.id}
                  >
                    <div className="goal-card-top">
                      <span className="goal-icon">
                        <GoalIcon category={g.category} />
                      </span>
                      <span className="pill success">
                        Priority {g.priority}
                      </span>
                    </div>
                    <span className="eyebrow">{g.category}</span>
                    <h3>{g.name}</h3>
                    <div className="goal-savings">
                      <strong>{money(g.saved)}</strong>
                      <span>saved so far</span>
                    </div>
                    <div className="progress-track">
                      <span style={{ width: forGoal(g).progress + "%" }} />
                    </div>
                    <div className="goal-footer">
                      <span>{Math.round(forGoal(g).progress)}% funded</span>
                      <span>Target: {dateIn(g.months)}</span>
                    </div>
                    <div className="data-row">
                      <span>Future planning target</span>
                      <strong>{money(forGoal(g).futureCost)}</strong>
                    </div>
                    <div className="data-row">
                      <span>Monthly requirement</span>
                      <strong>{money(forGoal(g).need)}</strong>
                    </div>
                    <p className="muted">
                      {g.annualRate}% annual price change · {money(g.extras)}{" "}
                      ownership allowance · {g.months} months
                    </p>
                    <CoachButton
                      goalId={g.id}
                      question={
                        "Help me plan this goal and explain its funding gap."
                      }
                      label="Help me plan this goal"
                    />
                    <div className="goal-detail-actions">
                      <button
                        className="text-button"
                        onClick={() => setEditing({ ...g })}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        className="icon-button"
                        aria-label={"Delete " + g.name}
                        onClick={() => setDeleting(g.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                      <div className="priority-control">
                        <button
                          className="icon-button"
                          disabled={i === 0}
                          aria-label={"Raise priority of " + g.name}
                          onClick={() => reorder(g.id, -1)}
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          className="icon-button"
                          disabled={i === plan.goals.length - 1}
                          aria-label={"Lower priority of " + g.name}
                          onClick={() => reorder(g.id, 1)}
                        >
                          <ArrowDown size={15} />
                        </button>
                      </div>
                    </div>
                    {deleting === g.id && (
                      <div className="notice">
                        <span>
                          Remove this goal and its saved amount from the plan?
                          <div className="inline-actions">
                            <button
                              className="text-button danger"
                              onClick={() => {
                                update({
                                  ...plan,
                                  goals: plan.goals
                                    .filter((x) => x.id !== g.id)
                                    .sort((a, b) => a.priority - b.priority)
                                    .map((x, j) => ({ ...x, priority: j + 1 })),
                                });
                                setDeleting(null);
                                notify("Goal removed from this plan.");
                              }}
                            >
                              Remove goal
                            </button>
                            <button
                              className="text-button"
                              onClick={() => setDeleting(null)}
                            >
                              Keep goal
                            </button>
                          </div>
                        </span>
                      </div>
                    )}
                  </article>
                )}
              </div>
            ))}
        </div>
      )}
      {!!plan.goals.length && (
        <LifeMap {...{ plan, update, notify, navigate }} embedded />
      )}
      {editing && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="goal-title"
            ref={dialogRef}
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">THE NEXT CHAPTER</span>
                <h2 id="goal-title">
                  {plan.goals.some((g) => g.id === editing.id)
                    ? "A little change of plan"
                    : "What are you dreaming of?"}
                </h2>
              </div>
              <button
                className="icon-button"
                aria-label="Close goal form"
                onClick={() => setEditing(null)}
              >
                <X />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const g = { ...editing, name: editing.name.trim() };
                if (!g.name) {
                  notify("Give your goal a name.");
                  return;
                }
                const existed = plan.goals.some((x) => x.id === g.id);
                update(
                  {
                    ...plan,
                    goals: existed
                      ? plan.goals.map((x) => (x.id === g.id ? g : x))
                      : [...plan.goals, g],
                  },
                  `${existed ? "Goal updated" : "Goal created"}: ${g.name}`,
                );
                setEditing(null);
                notify("Goal saved. Your whole plan has been recalculated.");
              }}
            >
              <div className="form-grid">
                <label className="field span-full">
                  <span>Give your goal a name</span>
                  <input
                    required
                    maxLength={80}
                    placeholder="A home to call my own"
                    value={editing.name}
                    onChange={(e) => field("name", e.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Category</span>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      field("category", e.target.value as Category)
                    }
                  >
                    {[
                      "Travel",
                      "Vehicle",
                      "Education",
                      "Home",
                      "Technology",
                      "Other",
                    ].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <NumberField
                  label="Target amount (Rs)"
                  min={1}
                  value={editing.target}
                  onChange={(v) => field("target", v)}
                />
                <NumberField
                  label="Already saved for this goal (Rs)"
                  value={editing.saved}
                  onChange={(v) => field("saved", v)}
                />
                <NumberField
                  label="Months from today"
                  min={1}
                  max={600}
                  value={editing.months}
                  onChange={(v) => field("months", v)}
                />
                <NumberField
                  label="Annual price change assumption (%)"
                  max={30}
                  step={0.1}
                  value={editing.annualRate}
                  onChange={(v) => field("annualRate", v)}
                  hint="An editable scenario, not a prediction."
                />
                <NumberField
                  label="True-cost allowance (Rs)"
                  value={editing.extras}
                  onChange={(v) => field("extras", v)}
                  hint="One total allowance for insurance, books, transport or other ownership costs."
                />
              </div>
              <div className="notice green">
                At these assumptions:{" "}
                {money(
                  required({ ...editing, months: Math.max(1, editing.months) }),
                )}{" "}
                per month to reach a planning target of{" "}
                {money(futureCost(editing))}.
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </button>
                <button className="primary" type="submit">
                  Save my goal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
