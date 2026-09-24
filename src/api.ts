import type { Plan, Goal } from "./types";
export type Facts = {
  summary: {
    capacity: number;
    required: number;
    shortfall: number;
    saved: number;
  };
  expenses: number;
  reserve: number;
  allocations: {
    goal: Goal;
    need: number;
    amount: number;
    gap: number;
    eta: number | null;
    futureCost: number;
    progress: number;
  }[];
};
export type ServerPlan = { plan: Plan; version: number; facts: Facts };
export type AuthResult = ServerPlan & {
  token: string;
  user: { name: string; email: string };
};
export type Health = {
  status: string;
  provider: string;
  model: string;
  aiConfigured: boolean;
  chamberConfigured?: boolean;
  database: string;
};
export type AgentFinding = {
  category: string;
  finding_summary: string;
  requires_attention: boolean;
  suggested_action: string;
};
export type ChamberVerdict = {
  monthly_summary: string;
  trade_off_explanation: string;
  suggested_whatif_scenario: string;
};
export type ChamberAnalysis = {
  findings: AgentFinding[];
  verdict: ChamberVerdict;
  monthly_surplus: number;
  goal_gap: number;
  source_version: number;
};
export type Change = {
  operation: "set" | "add" | "subtract";
  goal_id: string | null;
  field: string;
  value: number;
};
export type Scenario = {
  id: string;
  title: string;
  rationale: string;
  baseVersion: number;
  status: "proposed" | "verified" | "applied";
  changes: Change[];
  new_goals?: {
    name: string;
    category: string;
    target: number;
    months: number;
  }[];
  constraints: { goal_id: string; max_months: number }[];
  feasible?: boolean;
  comparison?: {
    before: Facts;
    after: Facts;
    goals: {
      id: string;
      name: string;
      beforeMonthly: number;
      afterMonthly: number;
      beforeEta: number | null;
      afterEta: number | null;
      beforeRequired: number;
      afterRequired: number;
    }[];
  };
};
export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  version: number;
  createdAt?: string;
  facts?: Facts;
  scenarios?: Scenario[];
  warnings?: string[];
  alternatives?: {
    id: string;
    name: string;
    monthlyRequired: number;
    planShortfall: number;
    condition: string;
    detail: string;
  }[];
  mode?: "general" | "coach" | "chamber" | "smartmatch";
  examples?: {
    kind: string;
    inputs: {
      principal: number;
      annual_rate: number;
      months: number;
      monthly: number;
    };
    results: Record<string, number>;
    assumption: string;
    label: string;
  }[];
  provider?: string;
};
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  token: string | null = null,
  body?: unknown,
  method?: string,
  timeoutMs = 45000,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api" + path, {
      method: method ?? (body === undefined ? "GET" : "POST"),
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({
      detail: "The backend returned an unreadable response.",
    }));
    if (!response.ok)
      throw new ApiError(
        typeof result.detail === "string"
          ? result.detail
          : "Check the values and try again.",
        response.status,
      );
    return result as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(
      "Cannot reach the backend. Start it with start-backend.cmd, then reconnect.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}
