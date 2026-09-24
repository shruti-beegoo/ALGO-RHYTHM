// @vitest-environment jsdom
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  within,
  cleanup,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { seed } from "./types";
import { allocation, summary, expenses, futureCost, progress } from "./engine";
import type { Plan } from "./types";
const facts = (p: Plan) => ({
  summary: summary(p),
  expenses: expenses(p.profile),
  reserve: p.profile.reserve,
  allocations: allocation(p).map((r) => ({
    ...r,
    futureCost: futureCost(r.goal),
    progress: progress(r.goal),
  })),
});
let plan: Plan,
  version: number,
  configured: boolean,
  chatRequests: number,
  verified: boolean,
  applied: boolean;
const proposal = {
  id: "scenario-1",
  title: "A little more room",
  rationale: "Review a daily living reduction.",
  baseVersion: 1,
  status: "proposed",
  changes: [
    { field: "living", goal_id: null, operation: "subtract", value: 1000 },
  ],
  constraints: [],
};
function response(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  );
}
beforeEach(() => {
  localStorage.clear();
  sessionStorage.setItem("trustline-entry", "workspace");
  plan = structuredClone(seed);
  version = 1;
  configured = true;
  chatRequests = 0;
  verified = false;
  applied = false;
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string, options: RequestInit) => {
      const body = options?.body ? JSON.parse(options.body as string) : null;
      if (path === "/api/health")
        return response({
          status: "ok",
          aiConfigured: configured,
          chamberConfigured: true,
          provider: "gemini",
          model: "test",
          database: "sqlite",
        });
      if (path === "/api/workspaces")
        return response(
          { token: "test-token", plan, version, facts: facts(plan) },
          201,
        );
      if (path === "/api/workspace" && options.method === "PUT") {
        plan = body.plan;
        version++;
        return response({ plan, version, facts: facts(plan) });
      }
      if (path === "/api/workspace")
        return response({ plan, version, facts: facts(plan) });
      if (path === "/api/messages") return response([]);
      if (path === "/api/chat") {
        chatRequests++;
        return response({
          id: "reply-1",
          mode: body.mode,
          role: "assistant",
          content: "Your plan leaves room to explore a different path.",
          version,
          facts: body.mode === "general" ? undefined : facts(plan),
          scenarios: body.mode === "general" ? [] : [proposal],
          provider: "gemini",
        });
      }
      if (path === "/api/chamber/analyze")
        return response({
          findings: [{
            category: "Daily living",
            finding_summary: "The category is stable in the supplied profile. Review it alongside your goals.",
            requires_attention: false,
            suggested_action: "Compare the total next month.",
          }],
          verdict: {
            monthly_summary: "Your categories leave room to make a deliberate choice.",
            trade_off_explanation: "A small flexible saving can help close the goal gap.",
            suggested_whatif_scenario: "SIMULATE THIS: Reduce daily living by Rs 500.",
          },
          monthly_surplus: 18000,
          goal_gap: 7562,
          source_version: version,
        });
      if (path === "/api/scenarios/scenario-1/verify") {
        verified = true;
        const after = { ...plan, profile: { ...plan.profile, living: 9000 } };
        return response({
          ...proposal,
          status: "verified",
          feasible: false,
          comparison: { before: facts(plan), after: facts(after), goals: [] },
        });
      }
      if (path === "/api/scenarios/scenario-1/apply") {
        applied = true;
        plan = { ...plan, profile: { ...plan.profile, living: 9000 } };
        version++;
        return response({ plan, version, facts: facts(plan) });
      }
      if (path === "/api/history")
        return response([
          {
            version: 1,
            reason: "Workspace created",
            createdAt: new Date().toISOString(),
            summary: summary(plan),
          },
        ]);
      return response({ detail: "Unexpected test request" }, 500);
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function setup() {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText(/Saved in local database/);
  return user;
}
describe("live coach wiring", () => {
  it("requires provider consent before sending", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Ask Trustline" }));
    const dialog = within(
      screen.getByRole("dialog", { name: "Trustline Coach" }),
    );
    await user.type(
      dialog.getByLabelText("Message Trustline Coach"),
      "Explain my plan.",
    );
    expect(
      (
        dialog.getByRole("button", {
          name: "Send message",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(chatRequests).toBe(0);
    await user.click(dialog.getByRole("checkbox"));
    await user.click(dialog.getByRole("button", { name: "Send message" }));
    await dialog.findByText(
      "Your plan leaves room to explore a different path.",
    );
    expect(chatRequests).toBe(1);
  });
  it("keeps proposals separate, verifies, then applies explicitly", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Ask Trustline" }));
    await user.click(screen.getByRole("checkbox"));
    await user.selectOptions(screen.getByLabelText("Perspective"), "coach");
    await user.click(screen.getByRole("checkbox"));
    await user.type(
      screen.getByLabelText("Message Trustline Coach"),
      "Reduce living costs.",
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("A little more room");
    expect(plan.profile.living).toBe(10000);
    expect(applied).toBe(false);
    await user.click(
      screen.getByRole("button", { name: /Confirm interpretation & verify/ }),
    );
    await screen.findByText("Calculated preview");
    expect(verified).toBe(true);
    expect(plan.profile.living).toBe(10000);
    await user.click(
      screen.getByRole("button", { name: /Apply these changes/ }),
    );
    await screen.findByText("Applied");
    expect(applied).toBe(true);
    expect(plan.profile.living).toBe(9000);
    expect(plan.profile.reserve).toBe(4000);
  });
  it("has a clear missing-key state and cannot fake an AI answer", async () => {
    configured = false;
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Ask Trustline" }));
    expect(screen.getAllByText(/Add your Gemini key/).length).toBeGreaterThan(
      0,
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Send message",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(chatRequests).toBe(0);
  });
  it("opens a selected goal's context", async () => {
    const user = await setup();
    await user.click(
      within(screen.getByRole("navigation")).getByRole("button", {
        name: "My goals",
      }),
    );
    await user.click(
      screen.getAllByRole("button", { name: "Ask AI Coach" })[0],
    );
    expect(
      (screen.getByLabelText("Conversation focus") as HTMLSelectElement).value,
    ).toBe("g3");
  });
  it("runs a separate consented multi-agent Chamber review", async () => {
    const user = await setup();
    await user.click(
      within(screen.getByRole("navigation")).getByRole("button", {
        name: /AI Chamber/,
      }),
    );
    const run = screen.getByRole("button", { name: "Open the Chamber" });
    expect(run).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("checkbox", { name: /Share my four category totals/ }));
    await user.click(run);
    expect(await screen.findByText("Your categories leave room to make a deliberate choice.")).toBeTruthy();
    expect(screen.getByText("SIMULATE THIS: Reduce daily living by Rs 500.")).toBeTruthy();
    expect(chatRequests).toBe(0);
  });
  it("shows provider errors without adding a fabricated response", async () => {
    const user = await setup();
    const original = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((input, opts) =>
      input === "/api/chat"
        ? response({ detail: "Gemini quota exhausted." }, 429)
        : original(input, opts),
    );
    await user.click(screen.getByRole("button", { name: "Ask Trustline" }));
    await user.click(screen.getByRole("checkbox"));
    await user.type(
      screen.getByLabelText("Message Trustline Coach"),
      "Explain my plan.",
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("Gemini quota exhausted.");
    expect(
      screen.queryByText("Your plan leaves room to explore a different path."),
    ).toBeNull();
    expect(
      (screen.getByLabelText("Message Trustline Coach") as HTMLTextAreaElement)
        .value,
    ).toBe("Explain my plan.");
  });
  it("reloads the backend workspace on refresh instead of replacing it with seed", async () => {
    localStorage.setItem("trustline-workspace-token", "test-token");
    plan.profile.income = 60000;
    const user = await setup();
    await user.click(
      within(screen.getByRole("navigation")).getByRole("button", {
        name: "Financial profile",
      }),
    );
    expect(
      screen.getByLabelText("Monthly take-home income (Rs)"),
    ).toHaveProperty("value", "60000");
    expect(
      vi.mocked(fetch).mock.calls.some(([path]) => path === "/api/workspaces"),
    ).toBe(false);
  });
  it("keeps general and planning chat separate and renews sharing consent", async () => {
    const user = await setup();
    await user.click(screen.getByRole("button", { name: "Ask Trustline" }));
    expect(
      (screen.getByLabelText("Perspective") as HTMLSelectElement).value,
    ).toBe("general");
    expect(screen.queryByLabelText("Conversation focus")).toBeNull();
    await user.click(screen.getByRole("checkbox"));
    await user.type(
      screen.getByLabelText("Message Trustline Coach"),
      "Explain budgeting.",
    );
    await user.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText(
      "Your plan leaves room to explore a different path.",
    );
    const request = vi
      .mocked(fetch)
      .mock.calls.find(([path]) => path === "/api/chat")!;
    expect(JSON.parse(request[1]!.body as string).mode).toBe("general");
    expect(JSON.parse(request[1]!.body as string).goal_id).toBeNull();
    await user.selectOptions(screen.getByLabelText("Perspective"), "coach");
    expect(
      screen.queryByText("Your plan leaves room to explore a different path."),
    ).toBeNull();
    expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
      false,
    );
    expect(screen.getByLabelText("Conversation focus")).toBeTruthy();
    await user.selectOptions(screen.getByLabelText("Perspective"), "general");
    expect(
      screen.getByText("Your plan leaves room to explore a different path."),
    ).toBeTruthy();
  });
});
