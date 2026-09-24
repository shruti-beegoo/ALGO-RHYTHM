import { useEffect, useState } from "react";
import {
  Flag,
  Route,
  FlaskConical,
  ShoppingBag,
  Sparkles,
  Settings2,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  ArrowUpRight,
  Sprout,
  Lightbulb,
  Download,
  Moon,
  Sun,
} from "lucide-react";
import { seed, type Plan } from "./types";
import { validatePlan } from "./engine";
import { FinancialProvider } from "./FinancialContext";
import { useWorkspace } from "./useWorkspace";
import { CoachProvider, CoachDrawer, CoachButton } from "./Coach";
import Goals from "./features/Goals";
import Profile from "./features/Profile";
import Pathways from "./features/Pathways";
import Lab from "./features/Lab";
import Marketplace from "./features/Marketplace";
import Chamber from "./features/Chamber";
import Insights from "./features/Insights";
import Kids from "./features/Kids";
import Roadmap from "./features/Roadmap";
import Landing from "./Landing";
import Auth from "./Auth";
import type { AuthResult } from "./api";
const nav = [
  ["goals", "My goals", Flag],
  ["pathways", "My pathways", Route],
  ["lab", "What-if lab", FlaskConical],
  ["marketplace", "SmartMatch", ShoppingBag],
  ["chamber", "AI Chamber", Sparkles],
  ["insights", "Future & insights", Lightbulb],
  ["kids", "Beginner Mode", Sprout],
  ["profile", "Financial profile", Settings2],
] as const;
function WorkspaceApp({ onExit, dark, onTheme }: { onExit: () => void; dark: boolean; onTheme: () => void }) {
  const savedUser = JSON.parse(
    localStorage.getItem("trustline-local-user") ??
      sessionStorage.getItem("trustline-local-user") ??
      "null",
  ) as { name?: string } | null;
  const displayName =
    sessionStorage.getItem("trustline-display-name") ||
    savedUser?.name ||
    "Guest";
  const [plan, setPlan] = useState<Plan>(() => {
    try {
      const s = localStorage.getItem("trustline-plan");
      const p = s ? JSON.parse(s) : null;
      return validatePlan(p) ? p : structuredClone(seed);
    } catch {
      return structuredClone(seed);
    }
  });
  const connection = useWorkspace(plan, setPlan);
  const [saved, setSaved] = useState(() => {
    try {
      return !!localStorage.getItem("trustline-plan");
    } catch {
      return false;
    }
  });
  const [page, setPage] = useState("goals"),
    [mobile, setMobile] = useState(false),
    [toast, setToast] = useState("");
  useEffect(() => {
    if (!saved) return;
    try {
      localStorage.setItem("trustline-plan", JSON.stringify(plan));
    } catch {
      setSaved(false);
      setToast(
        "Device storage is unavailable. Your plan stays in this session.",
      );
    }
  }, [plan, saved]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  const navigate = (p: string) => {
    const mergedLifeMap = p === "life-map";
    setPage(mergedLifeMap ? "goals" : p === "capture" ? "kids" : p);
    setMobile(false);
    if (mergedLifeMap)
      window.setTimeout(() => {
        const target = document.getElementById("life-map");
        if (typeof target?.scrollIntoView === "function")
          target.scrollIntoView({ behavior: "smooth" });
      }, 0);
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const update = (p: Plan, reason?: string) => {
    if (validatePlan(p)) void connection.save(p, reason);
    else
      setToast(
        "Please check your values. Amounts must be valid and timelines at least one month.",
      );
  };
  const props = {
    plan,
    token: connection.token,
    update,
    notify: setToast,
    navigate,
    autoBalance: async () => {
      const result = await connection.autoBalance();
      if (result)
        setToast(
          "Priorities auto-balanced and saved. Smaller monthly requirements now receive funding first.",
        );
    },
  };
  const current = nav.find((n) => page.startsWith(n[0]));
  return (
    <CoachProvider connection={connection} plan={plan}>
      <FinancialProvider server={connection.server}>
        <div className="app">
          <a className="skip-link" href="#main-content">
            Skip to main content
          </a>
          <aside className={"sidebar " + (mobile ? "open" : "")}>
            <a
              className="brand"
              href="#goals"
              onClick={(e) => {
                e.preventDefault();
                navigate("goals");
              }}
            >
              <span className="brand-mark">
                t<span>↗</span>
              </span>
              trustline<span className="brand-dot">.</span>
            </a>
            <button
              className="mobile-close icon-button"
              aria-label="Close menu"
              onClick={() => setMobile(false)}
            >
              <X />
            </button>
            <div className="workspace">
              <div className="avatar">
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div>
                <strong>Your personal space</strong>
                <small>
                  {connection.status === "ready"
                    ? displayName + " · database workspace"
                    : "Browser-only preview"}
                </small>
              </div>
              <ChevronRight size={14} />
            </div>
            <span className="nav-label">YOUR FINANCIAL JOURNEY</span>
            <nav>
              {nav.map(([id, label, Icon]) => (
                <button
                  className={page.startsWith(id) ? "active" : ""}
                  key={id}
                  onClick={() => navigate(id)}
                >
                  <Icon size={19} />
                  <span>{label}</span>
                  {id === "chamber" && <span className="new-badge">AI</span>}
                </button>
              ))}
            </nav>
            <div className="sidebar-bottom">
              <div className="sidebar-note">
                <Sprout size={24} />
                <strong>A future that feels like you.</strong>
                <p>
                  Dream a little. Plan a little.
                  <br />
                  Move forward with confidence.
                </p>
              </div>
              <button
                className="roadmap-link"
                onClick={() => navigate("roadmap")}
              >
                <Route size={17} /> What's next <ArrowUpRight size={15} />
              </button>
              <div className="trust-footer">
                <ShieldCheck size={14} /> Your choices. Always.
              </div>
            </div>
          </aside>
          {mobile && (
            <button
              className="scrim"
              aria-label="Close navigation"
              onClick={() => setMobile(false)}
            />
          )}
          <div className="main-shell">
            <header className="topbar">
              <div className="breadcrumb">
                <button
                  className="mobile-menu icon-button"
                  aria-label="Open navigation"
                  onClick={() => setMobile(true)}
                >
                  <Menu />
                </button>
                <span>My workspace</span>
                <ChevronRight size={14} />
                <strong>{current?.[1] ?? "Roadmap"}</strong>
              </div>
              <div className="topbar-right">
                <button className="theme-toggle" onClick={onTheme} aria-label={dark ? "Use light mode" : "Use dark mode"}>
                  {dark ? <Sun size={17} /> : <Moon size={17} />}
                  <span>{dark ? "Light" : "Dark"}</span>
                </button>
                <button className="text-button" onClick={onExit}>
                  Sign out
                </button>
                {page !== "kids" && <CoachButton />}
                <span className="demo-label">
                  <span className="live-dot" /> LOCAL DEMO
                </span>
                <button
                  className="save-button"
                  onClick={() => {
                    if (saved) {
                      try {
                        localStorage.removeItem("trustline-plan");
                      } catch {}
                      setSaved(false);
                      setToast(
                        "Browser backup removed. Your local database workspace is unchanged.",
                      );
                    } else {
                      setSaved(true);
                      setToast(
                        "An additional backup will be saved in this browser. The local database remains your primary saved plan.",
                      );
                    }
                  }}
                >
                  <Download size={14} />
                  {saved ? "Saved on device" : "Save on device"}
                </button>
                <div className="avatar small">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              </div>
            </header>
            <main
              id="main-content"
              inert={
                connection.status === "connecting" ||
                connection.status === "saving"
              }
            >
              <div
                className={
                  "workspace-status " +
                  (connection.status === "ready" ? "connected" : "")
                }
                role="status"
              >
                <span>
                  {connection.status === "ready"
                    ? "Saved in local database · Plan " +
                      connection.server?.version
                    : connection.status === "saving"
                      ? "Saving and verifying your plan…"
                      : connection.status === "connecting"
                        ? "Connecting to your local workspace…"
                        : "Browser-only preview · backend offline"}
                </span>
                {connection.status === "offline" && (
                  <button
                    className="text-button"
                    onClick={() => void connection.reconnect()}
                  >
                    Connect / load saved plan
                  </button>
                )}
              </div>
              {connection.error && (
                <div className="notice" role="alert">
                  {connection.error}
                </div>
              )}

              {page.startsWith("goals") ? (
                <Goals {...props} create={page === "goals:new"} />
              ) : page === "profile" ? (
                <Profile {...props} />
              ) : page === "pathways" ? (
                <Pathways {...props} />
              ) : page === "lab" ? (
                <Lab {...props} />
              ) : page === "marketplace" ? (
                <Marketplace {...props} />
              ) : page === "chamber" ? (
                <Chamber {...props} />
              ) : page === "insights" ? (
                <Insights {...props} />
              ) : page === "kids" ? (
                <Kids {...props} />
              ) : (
                <Roadmap />
              )}
            </main>
            <footer className="page-footer">
              <span>
                <span className="footer-brand">trustline.</span> A little
                clearer. A little closer.
              </span>
              <span>AI explains. Code calculates. You decide.</span>
            </footer>
          </div>
          <CoachDrawer />
          {toast && (
            <div className="toast" role="status">
              <ShieldCheck size={18} />
              {toast}
              <button
                className="icon-button"
                aria-label="Dismiss message"
                onClick={() => setToast("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
        </div>
      </FinancialProvider>
    </CoachProvider>
  );
}

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("trustline-theme") === "dark");
  const [entry, setEntry] = useState<"home" | "auth" | "workspace">(() =>
    sessionStorage.getItem("trustline-entry") === "workspace" ||
    (!!localStorage.getItem("trustline-workspace-token") &&
      !!localStorage.getItem("trustline-local-user"))
      ? "workspace"
      : "home",
  );
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("trustline-theme", dark ? "dark" : "light");
  }, [dark]);
  const toggleTheme = () => setDark((value) => !value);
  const enterWorkspace = (name: string) => {
    sessionStorage.setItem("trustline-entry", "workspace");
    sessionStorage.setItem("trustline-display-name", name);
    setEntry("workspace");
  };
  const enterAccount = (result: AuthResult, remember: boolean) => {
    localStorage.removeItem("trustline-workspace-token");
    sessionStorage.removeItem("trustline-workspace-token");
    (remember ? localStorage : sessionStorage).setItem(
      "trustline-workspace-token",
      result.token,
    );
    localStorage.removeItem("trustline-local-user");
    sessionStorage.removeItem("trustline-local-user");
    (remember ? localStorage : sessionStorage).setItem(
      "trustline-local-user",
      JSON.stringify(result.user),
    );
    enterWorkspace(result.user.name);
  };
  const enterGuest = () => {
    localStorage.removeItem("trustline-workspace-token");
    sessionStorage.removeItem("trustline-workspace-token");
    localStorage.removeItem("trustline-local-user");
    sessionStorage.removeItem("trustline-local-user");
    enterWorkspace("Guest");
  };
  const signOut = () => {
    localStorage.removeItem("trustline-workspace-token");
    sessionStorage.removeItem("trustline-workspace-token");
    sessionStorage.removeItem("trustline-display-name");
    localStorage.removeItem("trustline-local-user");
    sessionStorage.removeItem("trustline-local-user");
    sessionStorage.removeItem("trustline-entry");
    setEntry("home");
  };
  if (entry === "home")
    return <Landing onLogin={() => setEntry("auth")} onGuest={enterGuest} dark={dark} onTheme={toggleTheme} />;
  if (entry === "auth")
    return (
      <Auth
        onBack={() => setEntry("home")}
        onEnter={enterAccount}
        onGuest={enterGuest}
      />
    );
  return <WorkspaceApp onExit={signOut} dark={dark} onTheme={toggleTheme} />;
}
