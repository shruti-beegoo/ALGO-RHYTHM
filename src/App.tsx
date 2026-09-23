import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Flag,
  Route,
  FlaskConical,
  ShoppingBag,
  Sparkles,
  Settings2,
  ScanLine,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  ArrowUpRight,
  Sprout,
  Map,
  Lightbulb,
  Download,
} from "lucide-react";
import { seed, type Plan } from "./types";
import { validatePlan } from "./engine";
import Dashboard from "./features/Dashboard";
import Goals from "./features/Goals";
import Profile from "./features/Profile";
import LifeMap from "./features/LifeMap";
import Pathways from "./features/Pathways";
import Lab from "./features/Lab";
import Marketplace from "./features/Marketplace";
import Chamber from "./features/Chamber";
import Insights from "./features/Insights";
import Kids from "./features/Kids";
import Capture from "./features/Capture";
import Roadmap from "./features/Roadmap";
const nav = [
  ["overview", "Overview", LayoutDashboard],
  ["goals", "My goals", Flag],
  ["life-map", "Life map", Map],
  ["pathways", "My pathways", Route],
  ["lab", "What-if lab", FlaskConical],
  ["marketplace", "SmartMatch", ShoppingBag],
  ["chamber", "AI Chamber", Sparkles],
  ["insights", "Future & insights", Lightbulb],
  ["capture", "Goal capture", ScanLine],
  ["kids", "KidsMode", Sprout],
  ["profile", "Financial profile", Settings2],
] as const;
export default function App() {
  const [plan, setPlan] = useState<Plan>(() => {
    try {
      const s = localStorage.getItem("trustline-plan");
      const p = s ? JSON.parse(s) : null;
      return validatePlan(p) ? p : structuredClone(seed);
    } catch {
      return structuredClone(seed);
    }
  });
  const [saved, setSaved] = useState(() => {
    try {
      return !!localStorage.getItem("trustline-plan");
    } catch {
      return false;
    }
  });
  const [page, setPage] = useState("overview"),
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
    setPage(p);
    setMobile(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const update = (p: Plan) => {
    if (validatePlan(p)) setPlan(p);
    else
      setToast(
        "Please check your values. Amounts must be valid and timelines at least one month.",
      );
  };
  const props = { plan, update, notify: setToast, navigate };
  const current = nav.find((n) => page.startsWith(n[0]));
  return (
    <div className="app">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <aside className={"sidebar " + (mobile ? "open" : "")}>
        <a
          className="brand"
          href="#overview"
          onClick={(e) => {
            e.preventDefault();
            navigate("overview");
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
          <div className="avatar">Y</div>
          <div>
            <strong>Your personal space</strong>
            <small>{saved ? "Saved on this device" : "Guest workspace"}</small>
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
              {id === "chamber" && <span className="new-badge">DEMO</span>}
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
          <button className="roadmap-link" onClick={() => navigate("roadmap")}>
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
                    "Device copy removed. You are now in temporary guest mode.",
                  );
                } else {
                  setSaved(true);
                  setToast(
                    "Your plan will be saved in this browser on this device.",
                  );
                }
              }}
            >
              <Download size={14} />
              {saved ? "Saved on device" : "Save on device"}
            </button>
            <div className="avatar small">Y</div>
          </div>
        </header>
        <main id="main-content">
          {page === "overview" ? (
            <Dashboard {...props} />
          ) : page.startsWith("goals") ? (
            <Goals {...props} create={page === "goals:new"} />
          ) : page === "profile" ? (
            <Profile {...props} />
          ) : page === "life-map" ? (
            <LifeMap {...props} />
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
            <Kids />
          ) : page === "capture" ? (
            <Capture {...props} />
          ) : (
            <Roadmap />
          )}
        </main>
        <footer className="page-footer">
          <span>
            <span className="footer-brand">trustline.</span> A little clearer. A
            little closer.
          </span>
          <span>AI explains. Code calculates. You decide.</span>
        </footer>
      </div>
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
  );
}
