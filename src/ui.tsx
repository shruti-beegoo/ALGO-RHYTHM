import type { ReactNode } from "react";
import {
  Plane,
  Car,
  GraduationCap,
  House,
  Laptop,
  Flag,
  ArrowUpRight,
} from "lucide-react";
import type { Category, Plan } from "./types";
export type FeatureProps = {
  plan: Plan;
  token: string | null;
  update: (plan: Plan, reason?: string) => void;
  notify: (message: string) => void;
  navigate: (page: string) => void;
};
export const goalIcons = {
  Travel: Plane,
  Vehicle: Car,
  Education: GraduationCap,
  Home: House,
  Technology: Laptop,
  Other: Flag,
};
export function GoalIcon({ category }: { category: Category }) {
  const Icon = goalIcons[category];
  return <Icon size={20} />;
}
export function SectionTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={"panel " + className}>{children}</section>;
}
export function Empty({ action }: { action: () => void }) {
  return (
    <div className="empty">
      <Flag size={36} />
      <h3>Your next chapter starts here.</h3>
      <p>Add a goal to see your plan take shape.</p>
      <button className="primary" onClick={action}>
        Create your first goal <ArrowUpRight size={16} />
      </button>
    </div>
  );
}
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 1e9,
  step = 1,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        required
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) =>
          onChange(Math.min(max, Math.max(min, Number(e.target.value) || 0)))
        }
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
