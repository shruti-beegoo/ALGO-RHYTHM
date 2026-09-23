import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BrainCircuit,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  WalletCards,
} from "lucide-react";
import { api, ApiError, type AuthResult } from "./api";
import { seed } from "./types";

type AuthProps = {
  onBack: () => void;
  onEnter: (result: AuthResult, remember: boolean) => void;
  onGuest: () => void;
};

export default function Auth({ onBack, onEnter, onGuest }: AuthProps) {
  const [create, setCreate] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (create && name.trim().length < 2)
      return setError("Please enter your name.");
    if (!/^\S+@\S+\.\S+$/.test(email))
      return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");
    if (create && password.length < 8)
      return setError("Password must contain at least eight characters.");
    setBusy(true);
    try {
      const result = await api<AuthResult>(
        create ? "/signup" : "/login",
        null,
        create
          ? { name: name.trim(), email: email.trim(), password, plan: seed }
          : { email: email.trim(), password },
      );
      onEnter(result, remember);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 0
          ? "Cannot reach Trustline. Start the local backend and try again."
          : (e as Error).message,
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="auth-page">
      <button className="auth-back" onClick={onBack}>
        <ArrowLeft size={17} /> Back home
      </button>
      <section className="auth-shell">
        <div className="auth-form-panel">
          <a
            className="landing-logo"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              onBack();
            }}
          >
            <span>t↗</span> TRUSTLINE
          </a>
          <div className="auth-heading">
            <span className="landing-kicker">
              <Sparkles size={13} /> YOUR FINANCIAL SPACE
            </span>
            <h1>{create ? "Create your account" : "Welcome back"}</h1>
            <p>
              {create
                ? "Start shaping a financial future that feels like yours."
                : "Continue your journey with clarity and confidence."}
            </p>
          </div>
          <form onSubmit={submit} noValidate>
            {create && (
              <label>
                <span>Your name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="How should we greet you?"
                  autoComplete="name"
                />
              </label>
            )}
            <label>
              <span>Email address</span>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                type="email"
                autoComplete="email"
              />
            </label>
            <label>
              <span>Password</span>
              <div className="password-field">
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Six characters or more"
                  type={show ? "text" : "password"}
                  autoComplete={create ? "new-password" : "current-password"}
                />
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            <div className="auth-options">
              <label className="remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />{" "}
                Remember me on this device
              </label>
              <button
                type="button"
                className="auth-link"
                onClick={() =>
                  setError(
                    "Password recovery will be available when production accounts are connected.",
                  )
                }
              >
                Forgot password?
              </button>
            </div>
            {error && (
              <div className="auth-error" role="alert">
                {error}
              </div>
            )}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy ? "Please wait…" : create ? "Create account" : "Login"}
            </button>
          </form>
          <p className="auth-switch">
            {create ? "Already have a local profile?" : "New to Trustline?"}{" "}
            <button
              onClick={() => {
                setCreate(!create);
                setError("");
              }}
            >
              {create ? "Log in" : "Create account"}
            </button>
          </p>
          <div className="auth-divider">
            <span>or</span>
          </div>
          <button className="auth-guest" onClick={onGuest}>
            Continue as guest <span>No account needed</span>
          </button>
          <small className="auth-note">
            <LockKeyhole size={13} /> Passwords are sent only to your local
            FastAPI backend and stored as salted hashes.
          </small>
        </div>
        <div className="auth-visual">
          <div className="auth-visual-copy">
            <span className="landing-kicker">
              A LITTLE CLEARER. A LITTLE CLOSER.
            </span>
            <h2>Meet your money with a plan.</h2>
            <p>
              See your goals, explore your choices and ask AI to explain the
              road ahead.
            </p>
          </div>
          <div className="auth-desk">
            <div className="auth-screen">
              <div>
                <BrainCircuit size={28} />
                <span>TRUSTLINE AI</span>
              </div>
              <strong>Your plan, explained.</strong>
              <p>“What happens if I save a little more?”</p>
              <i>
                <Check size={15} /> Calculated and ready to review
              </i>
            </div>
            <div className="auth-person">
              <span />
              <i />
              <b />
            </div>
            <div className="auth-table">
              <WalletCards />
              <span />
              <span />
            </div>
          </div>
          <div className="auth-safety">
            <ShieldCheck size={18} />
            <span>
              <strong>You stay in control</strong>
              <small>AI explains. Code calculates. You decide.</small>
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
