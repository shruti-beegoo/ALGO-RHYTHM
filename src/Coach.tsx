import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  MessageCircle,
  Sparkles,
  Send,
  X,
  ShieldCheck,
  ArrowRight,
  History,
  LoaderCircle,
} from "lucide-react";
import { api, type ChatMessage, type Scenario, type ServerPlan } from "./api";
import type { WorkspaceConnection } from "./useWorkspace";
import { money, type Plan } from "./types";
import { dateIn } from "./engine";
type Mode = "coach" | "chamber" | "smartmatch";
type CoachState = {
  open: (goalId?: string, question?: string, mode?: Mode) => void;
  close: () => void;
  visible: boolean;
  goalId: string;
  setGoalId: (id: string) => void;
  draft: string;
  setDraft: (s: string) => void;
  mode: Mode;
  setMode: (m: Mode) => void;
  messages: ChatMessage[];
  busy: boolean;
  error: string;
  consent: boolean;
  setConsent: (v: boolean) => void;
  send: () => Promise<void>;
  verify: (s: Scenario) => Promise<void>;
  apply: (s: Scenario) => Promise<void>;
  connection: WorkspaceConnection;
  plan: Plan;
};
const Context = createContext<CoachState | null>(null);
export function useCoach() {
  const value = useContext(Context);
  if (!value) throw new Error("Coach context is missing");
  return value;
}
export function CoachProvider({
  children,
  connection,
  plan,
}: {
  children: ReactNode;
  connection: WorkspaceConnection;
  plan: Plan;
}) {
  const [visible, setVisible] = useState(false),
    [goalId, setGoalId] = useState(""),
    [draft, setDraft] = useState(""),
    [mode, setMode] = useState<Mode>("coach");
  const [messages, setMessages] = useState<ChatMessage[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [consent, setConsent] = useState(false);
  useEffect(() => {
    if (!connection.token) return;
    let live = true;
    api<ChatMessage[]>("/messages", connection.token)
      .then((r) => {
        if (live) setMessages(r);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [connection.token]);
  useEffect(() => {
    if (goalId && !plan.goals.some((g) => g.id === goalId)) setGoalId("");
  }, [plan.goals, goalId]);
  const open = (id = "", question = "", nextMode: Mode = "coach") => {
    setGoalId(id);
    setDraft(question);
    setMode(nextMode);
    setVisible(true);
  };
  const send = async () => {
    if (
      !draft.trim() ||
      !connection.server ||
      !connection.token ||
      busy ||
      connection.status !== "ready" ||
      !consent
    )
      return;
    const question = draft.trim(),
      version = connection.server.version;
    setBusy(true);
    setError("");
    const user: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
      version,
    };
    setMessages((m) => [...m, user]);
    setDraft("");
    try {
      const reply = await api<ChatMessage>("/chat", connection.token, {
        message: question,
        version,
        goal_id: goalId || null,
        mode,
        consent,
      });
      setMessages((m) => [...m, reply]);
    } catch (e) {
      setError((e as Error).message);
      setDraft(question);
      setMessages((m) => m.filter((x) => x.id !== user.id));
    } finally {
      setBusy(false);
    }
  };
  const verify = async (s: Scenario) => {
    if (!connection.server || !connection.token || busy) return;
    setBusy(true);
    setError("");
    try {
      const verified = await api<Scenario>(
        "/scenarios/" + s.id + "/verify",
        connection.token,
        { version: connection.server.version },
      );
      setMessages((m) =>
        m.map((x) => ({
          ...x,
          scenarios: x.scenarios?.map((y) => (y.id === s.id ? verified : y)),
        })),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const apply = async (s: Scenario) => {
    if (!connection.server || !connection.token || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<ServerPlan>(
        "/scenarios/" + s.id + "/apply",
        connection.token,
        { version: connection.server.version },
      );
      connection.accept(result);
      setMessages((m) =>
        m.map((x) => ({
          ...x,
          scenarios: x.scenarios?.map((y) =>
            y.id === s.id ? { ...y, status: "applied" } : y,
          ),
        })),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Context.Provider
      value={{
        open,
        close: () => setVisible(false),
        visible,
        goalId,
        setGoalId,
        draft,
        setDraft,
        mode,
        setMode,
        messages,
        busy,
        error,
        consent,
        setConsent,
        send,
        verify,
        apply,
        connection,
        plan,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function CoachButton({
  goalId,
  question,
  label = "Ask Trustline",
  mode = "coach",
}: {
  goalId?: string;
  question?: string;
  label?: string;
  mode?: Mode;
}) {
  const coach = useCoach();
  return (
    <button
      className="coach-trigger"
      onClick={() => coach.open(goalId, question, mode)}
    >
      <MessageCircle size={15} />
      {label}
    </button>
  );
}
function ScenarioCard({ scenario: s }: { scenario: Scenario }) {
  const c = useCoach(),
    stale = s.baseVersion !== c.connection.server?.version,
    find = (id: string | null) =>
      c.plan.goals.find((g) => g.id === id)?.name ?? "Monthly profile";
  return (
    <div className="coach-scenario">
      <div className="card-top">
        <h4>{s.title}</h4>
        <span
          className={"pill " + (s.status === "applied" ? "success" : "warm")}
        >
          {s.status === "applied"
            ? "Applied"
            : stale
              ? "Plan changed"
              : s.status === "verified"
                ? "Calculated preview"
                : "Proposed changes"}
        </span>
      </div>
      <p className="muted">{s.rationale}</p>
      <ul>
        {s.changes.map((change, i) => (
          <li key={i}>
            <strong>{find(change.goal_id)}</strong> ·{" "}
            {change.field === "purchase" ? "one-off withdrawal" : change.field}:{" "}
            {change.operation === "add"
              ? "+"
              : change.operation === "subtract"
                ? "−"
                : ""}
            {["months", "priority"].includes(change.field)
              ? change.value
              : money(change.value)}
            {change.field === "months"
              ? change.operation === "set"
                ? " months from now"
                : " months relative to the current deadline"
              : ""}
          </li>
        ))}
      </ul>
      {s.constraints.length > 0 && (
        <div className="coach-constraints">
          <strong>Deadline rules to confirm</strong>
          {s.constraints.map((rule, i) => (
            <p key={i}>
              {find(rule.goal_id)}: no later than {rule.max_months} months from
              now.
            </p>
          ))}
        </div>
      )}
      <small>
        <ShieldCheck size={12} /> Your monthly reserve and wellbeing budget stay
        protected.
      </small>
      {s.comparison && (
        <div className="coach-comparison">
          <div className="comparison-heading">
            <span>Calculated by Python</span>
            <span>Before → After</span>
          </div>
          {(["capacity", "required", "shortfall"] as const).map((key) => (
            <div className="data-row" key={key}>
              <span>
                {
                  {
                    capacity: "Available / month",
                    required: "Required / month",
                    shortfall: "Funding gap / month",
                  }[key]
                }
              </span>
              <strong>
                {money(s.comparison!.before.summary[key])} →{" "}
                {money(s.comparison!.after.summary[key])}
              </strong>
            </div>
          ))}
          {s.comparison.goals.map((g) => (
            <div className="data-row" key={g.id}>
              <span>{g.name}</span>
              <strong>
                {g.beforeEta === null ? "No fit" : dateIn(g.beforeEta)} →{" "}
                {g.afterEta === null ? "No fit" : dateIn(g.afterEta)}
              </strong>
            </div>
          ))}
          <p className="muted">
            {s.feasible
              ? "All current goal requirements fit this scenario's monthly capacity."
              : "A funding gap remains. This is a verified simulation, not a fully funded plan."}
          </p>
        </div>
      )}
      {s.status !== "applied" &&
        (!s.comparison ? (
          <button
            className="secondary"
            disabled={c.busy || stale || c.connection.status !== "ready"}
            onClick={() => c.verify(s)}
          >
            Confirm interpretation & verify <ArrowRight size={14} />
          </button>
        ) : (
          <button
            className="primary"
            disabled={c.busy || stale || c.connection.status !== "ready"}
            onClick={() => c.apply(s)}
          >
            Apply these changes <ArrowRight size={14} />
          </button>
        ))}
      {stale && s.status !== "applied" && (
        <p className="muted">
          This proposal used an older plan. Ask for a fresh scenario before
          applying it.
        </p>
      )}
    </div>
  );
}
export function CoachView({ embedded = false }: { embedded?: boolean }) {
  const c = useCoach(),
    bottom = useRef<HTMLDivElement>(null);
  const [history, setHistory] = useState<
      | {
          version: number;
          reason: string;
          createdAt: string;
          summary: { shortfall: number };
        }[]
      | null
    >(null),
    [historyError, setHistoryError] = useState("");
  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [c.messages.length, c.busy]);
  const connected = c.connection.status === "ready",
    configured = c.connection.health?.aiConfigured;
  const prompts =
    c.mode === "chamber"
      ? [
          "Analyse my monthly spending and explain the pressure on my goals.",
          "Suggest recovery scenarios while preserving wellbeing and my reserve.",
        ]
      : c.mode === "smartmatch"
        ? [
            "What should I consider when comparing alternatives for this goal?",
            "Explain how a lower target would affect my other goals.",
          ]
        : [
            "Explain my current funding gap.",
            "What if I reduce daily living spending by Rs 1,000 per month?",
            "Explain what changed in my latest plan.",
          ];
  return (
    <section
      className={"coach-view " + (embedded ? "embedded" : "")}
      aria-label="Trustline Coach"
    >
      <div className="coach-heading">
        <div className="coach-avatar">
          <Sparkles size={22} />
        </div>
        <div>
          <h2>Trustline Coach</h2>
          <p>
            {configured
              ? "Gemini · grounded in your plan"
              : "Connect Gemini to start a real conversation"}
          </p>
        </div>
        {!embedded && (
          <button
            className="icon-button"
            aria-label="Close coach"
            onClick={c.close}
          >
            <X />
          </button>
        )}
      </div>
      <div className="coach-body">
        {!connected && (
          <div className="notice">
            The backend is{" "}
            {c.connection.status === "connecting"
              ? "connecting"
              : c.connection.status === "saving"
                ? "saving your latest plan"
                : "offline"}
            . Chat is available once your plan is saved to the local database.
          </div>
        )}
        {connected && !configured && (
          <div className="notice">
            <span>
              Add your Gemini key to <code>backend/.env</code>, restart the
              backend, then{" "}
              <button
                className="text-button"
                onClick={() => c.connection.reconnect()}
              >
                reconnect
              </button>
              . Your financial planner works without an API key.{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
              >
                Get a key in Google AI Studio ↗
              </a>
            </span>
          </div>
        )}
        <div className="coach-context">
          <label className="field">
            <span>Conversation focus</span>
            <select
              value={c.goalId}
              onChange={(e) => c.setGoalId(e.target.value)}
            >
              <option value="">My whole plan</option>
              {c.plan.goals.map((g) => (
                <option value={g.id} key={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Perspective</span>
            <select
              value={c.mode}
              onChange={(e) => c.setMode(e.target.value as Mode)}
            >
              <option value="coach">Planning coach</option>
              <option value="chamber">Monthly Chamber analysis</option>
              <option value="smartmatch">SmartMatch trade-offs</option>
            </select>
          </label>
        </div>
        {c.messages.length === 0 && (
          <div className="coach-intro">
            <span className="eyebrow">A CONVERSATION WITH YOUR FUTURE</span>
            <h3>Let's make your next step clearer.</h3>
            <p>
              Ask about a goal, explore a trade-off, or describe a change.
              Nothing in your plan changes unless you choose Apply.
            </p>
          </div>
        )}
        <div className="coach-prompts">
          {prompts.map((p) => (
            <button key={p} disabled={c.busy} onClick={() => c.setDraft(p)}>
              {p}
              <ArrowRight size={13} />
            </button>
          ))}
        </div>
        <div
          className="coach-messages"
          aria-live="polite"
          aria-relevant="additions text"
        >
          {c.messages.map((m) => (
            <article className={"coach-message " + m.role} key={m.id}>
              <span className="eyebrow">
                {m.role === "user" ? "YOU" : "TRUSTLINE · GEMINI"}
                {m.role === "assistant" ? " · PLAN " + m.version : ""}
              </span>
              <p>{m.content}</p>
              {m.facts && (
                <div className="coach-facts">
                  <span>Verified for plan {m.version}</span>
                  <div>
                    <strong>{money(m.facts.summary.capacity)}</strong>
                    <small>available / month</small>
                  </div>
                  <div>
                    <strong>{money(m.facts.summary.shortfall)}</strong>
                    <small>funding gap / month</small>
                  </div>
                  <div>
                    <strong>{money(m.facts.reserve)}</strong>
                    <small>protected / month</small>
                  </div>
                </div>
              )}
              {!!m.alternatives?.length && (
                <div className="coach-comparison">
                  <span className="eyebrow">
                    CONTROLLED CATALOGUE · SAMPLE PRICES
                  </span>
                  {m.alternatives.map((option) => (
                    <div className="data-row" key={option.id}>
                      <span>
                        {option.name}
                        <small style={{ display: "block" }}>
                          {option.condition} · plan gap{" "}
                          {money(option.planShortfall)}
                        </small>
                      </span>
                      <strong>{money(option.monthlyRequired)} / month</strong>
                    </div>
                  ))}
                  <p className="muted">
                    Computed using the same Python engine. Choose an alternative
                    from the SmartMatch page after checking its requirements.
                  </p>
                </div>
              )}
              {m.warnings?.map((warning, i) => (
                <div className="notice" key={i}>
                  A proposal was withheld: {warning}
                </div>
              ))}
              {m.scenarios?.map((s) => (
                <ScenarioCard scenario={s} key={s.id} />
              ))}
            </article>
          ))}
          {c.busy && (
            <div className="coach-thinking" role="status">
              <LoaderCircle size={16} /> Working through your plan…
            </div>
          )}
          <div ref={bottom} />
        </div>
        {(c.error || historyError) && (
          <div className="notice" role="alert">
            {c.error || historyError}
          </div>
        )}
        {connected && (
          <button
            className="text-button"
            onClick={async () => {
              if (history) {
                setHistory(null);
                return;
              }
              try {
                setHistoryError("");
                setHistory(await api("/history", c.connection.token));
              } catch (e) {
                setHistoryError((e as Error).message);
              }
            }}
          >
            <History size={14} />
            {history ? "Hide plan history" : "View plan history"}
          </button>
        )}
        {history && (
          <div className="coach-history">
            {history.map((h) => (
              <div className="data-row" key={h.version}>
                <span>
                  Version {h.version} · {h.reason}
                  <small>{new Date(h.createdAt).toLocaleString()}</small>
                </span>
                <strong>{money(h.summary.shortfall)} gap</strong>
              </div>
            ))}
          </div>
        )}
      </div>
      <form
        className="coach-compose"
        onSubmit={(e) => {
          e.preventDefault();
          void c.send();
        }}
      >
        <label className="coach-consent">
          <input
            type="checkbox"
            checked={c.consent}
            onChange={(e) => c.setConsent(e.target.checked)}
          />
          Share my question, recent conversation and relevant plan figures with
          Google Gemini. Use sample data when testing a free API tier.
        </label>
        <div>
          <textarea
            aria-label="Message Trustline Coach"
            placeholder="What would you like to explore?"
            rows={3}
            maxLength={2000}
            value={c.draft}
            onChange={(e) => c.setDraft(e.target.value)}
            disabled={c.busy}
          />
          <button
            className="primary"
            type="submit"
            disabled={
              !connected ||
              !configured ||
              !c.consent ||
              !c.draft.trim() ||
              c.busy
            }
            aria-label="Send message"
          >
            <Send size={18} />
          </button>
        </div>
        <small>AI explains. Python verifies. You choose what to apply.</small>
      </form>
    </section>
  );
}
export function CoachDrawer() {
  const c = useCoach(),
    panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!c.visible) return;
    const prior = document.activeElement as HTMLElement;
    panel.current?.querySelector<HTMLElement>("button")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") c.close();
      if (e.key === "Tab") {
        const items = panel.current?.querySelectorAll<HTMLElement>(
          "button:not(:disabled),select,textarea,input,a[href]",
        );
        if (!items?.length) return;
        const first = items[0],
          last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.body.style.overflow = old;
      prior?.focus();
    };
  }, [c.visible]);
  return c.visible ? (
    <div
      className="coach-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) c.close();
      }}
    >
      <div
        className="coach-drawer"
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Trustline Coach"
      >
        <CoachView />
      </div>
    </div>
  ) : null;
}
