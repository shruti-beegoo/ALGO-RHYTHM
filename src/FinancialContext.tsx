import { createContext, useContext, type ReactNode } from "react";
import type { Facts, ServerPlan } from "./api";
import type { Plan } from "./types";
import { allocation, summary, expenses, futureCost, progress } from "./engine";
const Context = createContext<ServerPlan | null>(null);
export function FinancialProvider({
  server,
  children,
}: {
  server: ServerPlan | null;
  children: ReactNode;
}) {
  return <Context.Provider value={server}>{children}</Context.Provider>;
}
export function usePlanFacts(plan: Plan): Facts {
  const server = useContext(Context);
  if (server && JSON.stringify(server.plan) === JSON.stringify(plan))
    return server.facts;
  // Browser-only/offline and unsaved experiments remain explicit previews.
  return {
    summary: summary(plan),
    expenses: expenses(plan.profile),
    reserve: plan.profile.reserve,
    allocations: allocation(plan).map((r) => ({
      ...r,
      futureCost: futureCost(r.goal),
      progress: progress(r.goal),
    })),
  };
}
