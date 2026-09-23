// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("public entry flow", () => {
  it("opens on the Trustline homepage and can explore the local demo", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: /Your money/ })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Explore the demo" }));
    expect(await screen.findByText("YOUR FINANCIAL JOURNEY")).toBeTruthy();
  });

  it("validates login and enters the workspace", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Login/ }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(screen.getByRole("alert").textContent).toMatch(/valid email/i);
    await user.type(screen.getByLabelText("Email address"), "demo@trustline.mu");
    await user.type(screen.getByLabelText("Password"), "samplepass");
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(await screen.findByText("YOUR FINANCIAL JOURNEY")).toBeTruthy();
    expect(localStorage.getItem("trustline-local-user")).not.toBeNull();
  });

  it("returns from the workspace to the homepage", async () => {
    sessionStorage.setItem("trustline-entry", "workspace");
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Home" }));
    expect(screen.getByRole("heading", { level: 1, name: /Your money/ })).toBeTruthy();
  });
});
