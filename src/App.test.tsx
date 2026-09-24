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
    expect(nav().queryByRole("button", { name: "Life map" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Your life map" })).toBeTruthy();
    expect(screen.getByText("Available monthly surplus")).toBeTruthy();
    expect(screen.getByText(/Capacity Deficit:/)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Import Goal Screenshot" }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Ask AI Coach" }),
    ).toHaveLength(3);
  });
  it("persists the selected dark theme across the app", async () => {
    const user = start();
    await user.click(screen.getByRole("button", { name: "Use dark mode" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(localStorage.getItem("trustline-theme")).toBe("dark");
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
  it("requires confirmation of extracted text goals", async () => {
    const user = start();
    await user.click(nav().getByRole("button", { name: "Beginner Mode" }));
    await user.type(
      screen.getByLabelText("Paste your listing or quotation"),
      "Work laptop\nPrice: Rs 38,000",
    );
    await user.click(
      screen.getByRole("button", { name: "Review extracted details" }),
    );
    expect(
      (screen.getByLabelText("Confirm target price (Rs)") as HTMLInputElement)
        .value,
    ).toBe("38000");
    await user.click(
      screen.getByRole("button", { name: "Confirm and create goal" }),
    );
    expect(screen.getByRole("heading", { name: "Work laptop" })).toBeTruthy();
  });
  it("shows friendly empty states for an empty plan", async () => {
    localStorage.setItem(
      "trustline-plan",
      JSON.stringify({ ...seed, goals: [] }),
    );
    start();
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
    await user.click(nav().getByRole("button", { name: "Beginner Mode" }));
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
