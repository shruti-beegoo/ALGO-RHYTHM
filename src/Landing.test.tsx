// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { seed } from "./types";
import { allocation, expenses, summary } from "./engine";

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
  sessionStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("offline"))),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("public entry flow", () => {
  it("opens on the Trustline homepage and can explore the local demo", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      screen.getByRole("heading", { level: 1, name: /Your money/ }),
    ).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Explore the demo" }));
    expect(await screen.findByText("YOUR FINANCIAL JOURNEY")).toBeTruthy();
  });

  it("validates login and enters the workspace", async () => {
    vi.mocked(fetch).mockImplementation((path) =>
      path === "/api/login"
        ? response({
            token: "account-token",
            user: { name: "Demo", email: "demo@trustline.mu" },
            plan: seed,
            version: 1,
            facts: {
              summary: summary(seed),
              expenses: expenses(seed.profile),
              reserve: seed.profile.reserve,
              allocations: allocation(seed),
            },
          })
        : path === "/api/health"
          ? response({
              status: "ok",
              provider: "gemini",
              model: "test",
              aiConfigured: true,
              database: "sqlite",
            })
          : path === "/api/workspace"
            ? response({
                plan: seed,
                version: 1,
                facts: {
                  summary: summary(seed),
                  expenses: expenses(seed.profile),
                  reserve: seed.profile.reserve,
                  allocations: allocation(seed),
                },
              })
            : response([]),
    );
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Login/ }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(screen.getByRole("alert").textContent).toMatch(/valid email/i);
    await user.type(
      screen.getByLabelText("Email address"),
      "demo@trustline.mu",
    );
    await user.type(screen.getByLabelText("Password"), "samplepass");
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(await screen.findByText("YOUR FINANCIAL JOURNEY")).toBeTruthy();
    expect(localStorage.getItem("trustline-workspace-token")).toBe(
      "account-token",
    );
  });

  it("returns from the workspace to the homepage", async () => {
    sessionStorage.setItem("trustline-entry", "workspace");
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(
      screen.getByRole("heading", { level: 1, name: /Your money/ }),
    ).toBeTruthy();
  });

  it("shows backend login errors and keeps the user on the form", async () => {
    vi.mocked(fetch).mockImplementation((path) =>
      path === "/api/login"
        ? response({ detail: "The password is incorrect." }, 401)
        : response([]),
    );
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Login/ }));
    await user.type(
      screen.getByLabelText("Email address"),
      "demo@trustline.mu",
    );
    await user.type(screen.getByLabelText("Password"), "wrongpass");
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(await screen.findByRole("alert")).toHaveProperty(
      "textContent",
      "The password is incorrect.",
    );
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });
});
