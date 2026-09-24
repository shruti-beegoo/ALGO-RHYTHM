import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  GripVertical,
  Pencil,
  Search,
  Sliders,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCoach } from "../Coach";
import { dateIn } from "../engine";
import { money, type Goal } from "../types";
import { GoalIcon } from "../ui";

type GoalFacts = {
  need: number;
  amount: number;
  gap: number;
  futureCost: number;
  progress: number;
};
type Props = {
  goal: Goal;
  facts: GoalFacts;
  index: number;
  total: number;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onReorder: (direction: number) => void;
  onNavigate: (page: string) => void;
};

export default function GoalCard({
  goal,
  facts,
  index,
  total,
  deleting,
  onEdit,
  onDelete,
  onCancelDelete,
  onConfirmDelete,
  onReorder,
  onNavigate,
}: Props) {
  const coach = useCoach();
  const conflict = facts.gap > 0.5;
  const priorityTone =
    goal.priority === 1 ? "first" : goal.priority === 2 ? "second" : "later";
  const artwork = goal.category === "Education" ? "/goal-art/education.svg" : goal.category === "Travel" ? "/goal-art/travel.svg" : goal.category === "Vehicle" ? "/goal-art/transport.svg" : null;
  return (
    <article className={`enhanced-goal-card ${conflict ? "has-conflict" : ""}`}>
      <div className={`goal-cover ${goal.category.toLowerCase()}`}>
        {artwork && <img className="goal-cover-image" src={artwork} alt="" />}
        <GripVertical className="goal-drag-handle" aria-hidden="true" />
        <span className={`goal-priority-badge ${priorityTone}`}>
          #{goal.priority} Priority
        </span>
        <span className="goal-cover-icon">
          <GoalIcon category={goal.category} />
        </span>
        <div className="goal-cover-copy">
          <span>{goal.category}</span>
          <h3>{goal.name}</h3>
        </div>
      </div>
      <div className="goal-card-body">
        <div className="goal-status-row">
          <span className={`goal-status ${conflict ? "conflict" : "on-track"}`}>
            {conflict ? (
              <AlertTriangle size={14} />
            ) : (
              <CheckCircle2 size={14} />
            )}
            {conflict ? "Capacity Conflict" : "On Track"}
          </span>
          <span className="goal-date">Target: {dateIn(goal.months)}</span>
        </div>
        <div className="goal-progress-copy">
          <span>
            <b>{money(goal.saved)}</b> saved
          </span>
          <strong>{Math.round(facts.progress)}% funded</strong>
        </div>
        <div
          className="milestone-progress"
          aria-label={`${Math.round(facts.progress)}% funded`}
        >
          <span style={{ width: `${facts.progress}%` }} />
          <i style={{ left: "25%" }} />
          <i style={{ left: "50%" }} />
          <i style={{ left: "75%" }} />
        </div>
        <div className="goal-target-caption">
          Current target {money(goal.target)}
        </div>
        <div className="goal-metrics">
          <div>
            <span>Inflation-adjusted target</span>
            <strong>{money(facts.futureCost)}</strong>
            <small>{goal.annualRate}% annual price change</small>
          </div>
          <div className={conflict ? "metric-conflict" : ""}>
            <span>Monthly requirement</span>
            <strong>
              {money(facts.need)} <em>/ mo</em>
            </strong>
            <small>
              {conflict
                ? `${money(facts.gap)} above available allocation`
                : `${money(facts.amount)} allocated`}
            </small>
          </div>
        </div>
        <span className="true-cost-chip">
          {goal.extras > 0
            ? `+ ${money(goal.extras)} ownership allowance included`
            : "No additional ownership allowance"}
        </span>
        <div className="goal-smart-actions">
          <button
            className="goal-ai-action"
            onClick={() =>
              coach.open(
                goal.id,
                "Help me plan this goal and explain its funding gap.",
                "coach",
              )
            }
          >
            <Sparkles size={15} /> Ask AI Coach
          </button>
          <button
            className="goal-alternative-action"
            onClick={() => onNavigate("marketplace")}
          >
            <Search size={15} /> SmartMatch Cheaper Alternatives{" "}
            <ArrowUpRight size={14} />
          </button>
          <button
            className="goal-simulate-action"
            onClick={() => onNavigate("lab")}
          >
            <Sliders size={15} /> Simulate in What-If
          </button>
        </div>
        <div className="goal-management-actions">
          <button className="text-button" onClick={onEdit}>
            <Pencil size={13} /> Edit details
          </button>
          <button className="text-button danger" onClick={onDelete}>
            <Trash2 size={13} /> Delete
          </button>
          <div className="priority-control" aria-label={`Reorder ${goal.name}`}>
            <button
              className="icon-button"
              disabled={index === 0}
              aria-label={`Raise priority of ${goal.name}`}
              onClick={() => onReorder(-1)}
            >
              <ArrowUp size={15} />
            </button>
            <button
              className="icon-button"
              disabled={index === total - 1}
              aria-label={`Lower priority of ${goal.name}`}
              onClick={() => onReorder(1)}
            >
              <ArrowDown size={15} />
            </button>
          </div>
        </div>
        {deleting && (
          <div className="notice goal-delete-notice">
            <span>Remove this goal and its saved amount from the plan?</span>
            <div className="inline-actions">
              <button className="text-button danger" onClick={onConfirmDelete}>
                Remove goal
              </button>
              <button className="text-button" onClick={onCancelDelete}>
                Keep goal
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
