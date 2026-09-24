// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { seed } from "./types";
beforeEach(() => {
  localStorage.clear();
  sessionStorage.setItem("trustline-entry", "workspace");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValue(
        new Error("Backend offline during frontend-only tests"),
      ),
  );
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const start = () => {
  const user = userEvent.setup();
  render(<App />);
  return user;
};
const nav = () => within(screen.getByRole("navigation"));
describe("connected local prototype", () => {
  it("opens on goals and keeps the product overview on the public homepage", () => {
    start();
    expect(screen.getByRole("heading", { name: "My goals" })).toBeTruthy();
    expect(nav().queryByRole("button", { name: "Overview" })).toBeNull();
    expect(screen.getByText("Available monthly surplus")).toBeTruthy();
    expect(screen.getByText(/Capacity Deficit:/)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Kids wish builder" }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Ask AI Coach" }),
    ).toHaveLength(3);
  });
  it("creates a goal from the goals page", async () => {
    const user = start();
    await user.click(screen.getByRole("button", { name: "New goal" }));
    await user.type(
      screen.getByLabelText("Give your goal a name"),
      "A new adventure",
    );
    await user.click(screen.getByRole("button", { name: "Save my goal" }));
    expect(
      screen.getByRole("heading", { name: "A new adventure" }),
    ).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("previews and applies a balanced path without a funding conflict", async () => {
    const user = start();
    await user.click(nav().getByRole("button", { name: "My pathways" }));
    await user.click(
      screen.getByRole("button", { name: "Choose balanced path" }),
    );
    expect(screen.getByRole("heading", { name: "Your life map" })).toBeTruthy();
    expect(screen.queryByText(/Your goals currently need/)).toBeNull();
  });
  it("saves changes on device only after choosing persistence", async () => {
    const user = start();
    expect(localStorage.getItem("trustline-plan")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save on device" }));
    await user.click(nav().getByRole("button", { name: "Financial profile" }));
    const input = screen.getByLabelText("Monthly take-home income (Rs)");
    await user.clear(input);
    await user.type(input, "60000");
    await user.click(
      screen.getByRole("button", { name: "Save financial profile" }),
    );
    expect(
      JSON.parse(localStorage.getItem("trustline-plan")!).profile.income,
    ).toBe(60000);
    await user.click(screen.getByRole("button", { name: "Saved on device" }));
    expect(localStorage.getItem("trustline-plan")).toBeNull();
  });
  it("keeps what-if changes separate until applied", async () => {
    const user = start();
    await user.click(screen.getByRole("button", { name: "Save on device" }));
    await user.click(nav().getByRole("button", { name: "What-if lab" }));
    await user.click(screen.getByRole("button", { name: "Income drops 20%" }));
    expect(
      JSON.parse(localStorage.getItem("trustline-plan")!).profile.income,
    ).toBe(55000);
    await user.click(
      screen.getByRole("button", { name: "Apply this scenario" }),
    );
    expect(
      JSON.parse(localStorage.getItem("trustline-plan")!).profile.income,
    ).toBe(44000);
  });
  it("recalculates priorities without changing saved balances", async () => {
    const user = start();
    await user.click(screen.getByRole("button", { name: "Save on device" }));
    await user.click(nav().getByRole("button", { name: "My goals" }));
    await user.click(
      screen.getByRole("button", {
        name: "Raise priority of My first electric car",
      }),
    );
    const p = JSON.parse(localStorage.getItem("trustline-plan")!);
    expect(p.goals.find((g: { id: string }) => g.id === "g2").priority).toBe(2);
    expect(
      p.goals.reduce((n: number, g: { saved: number }) => n + g.saved, 0),
    ).toBe(315000);
  });
  it("captures a kids wish only after review and keeps the adult plan unchanged", async () => {
    const user = start();
    const adultPlan = localStorage.getItem("trustline-plan");
    await user.click(nav().getByRole("button", { name: "KidsMode" }));
    expect(nav().queryByRole("button", { name: "Goal capture" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Add my wish" }));
    await user.click(screen.getByText("Have a listing? Paste it here"));
    await user.type(
      screen.getByLabelText("Paste a listing"),
      "My telescope\nPrice: Rs 3,800",
    );
    await user.click(
      screen.getByRole("button", { name: "Find name and price" }),
    );
    expect(
      (screen.getByLabelText("Wish price (Rs)") as HTMLInputElement).value,
    ).toBe("3800");
    expect(screen.queryByRole("heading", { name: "My telescope" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Save my wish" }));
    expect(screen.getByRole("heading", { name: "My telescope" })).toBeTruthy();
    expect(localStorage.getItem("trustline-plan")).toBe(adultPlan);
    await user.click(nav().getByRole("button", { name: "My goals" }));
    await user.click(nav().getByRole("button", { name: "KidsMode" }));
    expect(screen.getByRole("heading", { name: "My telescope" })).toBeTruthy();
    expect(
      (screen.getByLabelText("I've already saved (Rs)") as HTMLInputElement)
        .value,
    ).toBe("0");
  });
  it("requires manual price review for ambiguous listings and cancel preserves the wish", async () => {
    localStorage.setItem("trustline-kids-wish", "invalid json");
    const user = start();
    await user.click(nav().getByRole("button", { name: "KidsMode" }));
    await user.click(screen.getByRole("button", { name: "Add my wish" }));
    await user.click(screen.getByText("Have a listing? Paste it here"));
    await user.type(
      screen.getByLabelText("Paste a listing"),
      "Bicycle Rs 6000 delivery Rs 500",
    );
    await user.click(
      screen.getByRole("button", { name: "Find name and price" }),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Save my wish",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("heading", { name: "My new bicycle" }),
    ).toBeTruthy();
  });
  it("shows friendly empty states for an empty plan", async () => {
    localStorage.setItem(
      "trustline-plan",
      JSON.stringify({ ...seed, goals: [] }),
    );
    const user = start();
    await user.click(nav().getByRole("button", { name: "Life map" }));
    expect(
      screen.getByRole("button", { name: "Create your first goal" }),
    ).toBeTruthy();
  });
  it("recovers from invalid stored data", () => {
    localStorage.setItem("trustline-plan", "broken json");
    start();
    expect(screen.getByRole("heading", { name: "My goals" })).toBeTruthy();
  });
  it("renders each future tool and the KidsMode flow", async () => {
    const user = start();
    await user.click(nav().getByRole("button", { name: "Future & insights" }));
    for (const label of [
      "Butterfly effect",
      "Can I buy this?",
      "Goal discovery",
      "Goal DNA",
      "Reality receipt",
    ]) {
      await user.click(screen.getByRole("button", { name: label }));
      expect(
        screen.getByRole("heading", { name: "Meet your possible future" }),
      ).toBeTruthy();
    }
    expect(
      screen.getByRole("button", { name: "Download receipt" }),
    ).toBeTruthy();
    await user.click(nav().getByRole("button", { name: "KidsMode" }));
    expect(
      screen.getByRole("heading", { name: "A little wish. A bright future." }),
    ).toBeTruthy();
  });
  it("selects a SmartMatch option and preserves the monthly reserve", async () => {
    const user = start();
    await user.click(screen.getByRole("button", { name: "Save on device" }));
    await user.click(nav().getByRole("button", { name: "SmartMatch" }));
    await user.click(
      screen.getAllByRole("button", { name: "Choose this alternative" })[0],
    );
    const p = JSON.parse(localStorage.getItem("trustline-plan")!);
    expect(p.profile.reserve).toBe(4000);
    expect(p.goals.find((g: { id: string }) => g.id === "g1").target).toBe(
      48000,
    );
    expect(screen.getByRole("heading", { name: "Your life map" })).toBeTruthy();
  });
});
