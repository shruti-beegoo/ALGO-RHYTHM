import { useEffect, useState } from "react";
import { ArrowRight, Car, CheckCircle2, HeartPulse, ReceiptText, RefreshCw, ShieldCheck, Sparkles, UtensilsCrossed } from "lucide-react";
import { api, type ChamberAnalysis } from "../api";
import { useCoach } from "../Coach";
import type { FeatureProps } from "../ui";
import { SectionTitle } from "../ui";

const specialists = [
  ["Daily living", "Food, groceries and dining choices", UtensilsCrossed],
  ["Commitments", "Bills, utilities and subscriptions", ReceiptText],
  ["Mobility", "Transport, fuel, taxis and transit", Car],
  ["Wellbeing", "Health, leisure and personal care", HeartPulse],
] as const;
const money = (value: number) => new Intl.NumberFormat("en-MU", { maximumFractionDigits: 0 }).format(value);

export default function Chamber({ navigate }: FeatureProps) {
  const coach = useCoach();
  const { connection } = coach;
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState<ChamberAnalysis | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => { coach.close(); }, []);
  useEffect(() => {
    if (!busy) return;
    setElapsed(0);
    const started = Date.now();
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [busy]);

  const analyze = async () => {
    if (!connection.token || !consent || busy) return;
    setBusy(true);
    setError("");
    try {
      setAnalysis(await api<ChamberAnalysis>("/chamber/analyze", connection.token, {}, "POST", 180000));
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const simulate = () => {
    if (analysis) try { sessionStorage.setItem("trustline-chamber-scenario", analysis.verdict.suggested_whatif_scenario); } catch {}
    navigate("lab");
  };
  const unavailable = Boolean(connection.health && connection.health.chamberConfigured === false);

  return (
    <div className="chamber-page">
      <SectionTitle eyebrow="FOUR PERSPECTIVES. ONE CLEAR VERDICT." title="Your monthly AI Chamber" description="Four financial specialists review the category totals in your saved profile at the same time. A fifth agent turns their findings into one practical, balanced next step." />
      <section className="chamber-hero">
        <div className="chamber-hero-copy">
          <span className="chamber-kicker"><Sparkles size={15} /> Multi-agent analysis</span>
          <h3>Let your spending categories speak to each other.</h3>
          <p>The Chamber looks for pressure and trade-offs across everyday living, commitments, mobility and wellbeing. It reads aggregate monthly totals; it does not receive bank transactions or change your plan.</p>
          <label className="chamber-consent">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            <span>Share my four category totals, monthly surplus and goal gap with Google Gemini for this analysis.</span>
          </label>
          {unavailable && <div className="chamber-error">Add <code>GEMINI_API_KEY</code> to <code>backend/.env</code>, then restart the backend.</div>}
          {error && <div className="chamber-error">{error}</div>}
          <button className="primary chamber-run" onClick={analyze} disabled={!consent || !connection.token || busy || unavailable}>
            {busy ? <RefreshCw className="spin" size={18} /> : <Sparkles size={18} />}
            {busy ? `Specialists are reviewing · ${elapsed}s` : analysis ? "Run a fresh review" : "Open the Chamber"}
          </button>
          <small className="chamber-time-note">A complete review can take up to three minutes. Keep this page open.</small>
        </div>
        <div className="specialist-grid">
          {specialists.map(([name, description, Icon], index) => (
            <article className={busy ? "specialist-card is-working" : "specialist-card"} key={name}>
              <span className="specialist-number">0{index + 1}</span><Icon size={24} /><strong>{name}</strong><p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      {analysis && <>
        <div className="chamber-result-heading">
          <div><span className="eyebrow">SPECIALIST FINDINGS</span><h3>Your month, from four angles</h3></div>
          <span className="chamber-version"><CheckCircle2 size={15} /> Based on plan v{analysis.source_version}</span>
        </div>
        <section className="finding-grid">
          {analysis.findings.map((finding) => (
            <article className="finding-card" key={finding.category}>
              <div className="finding-topline"><h4>{finding.category}</h4><span className={finding.requires_attention ? "attention-pill" : "steady-pill"}>{finding.requires_attention ? "Review" : "Steady"}</span></div>
              <p>{finding.finding_summary}</p>
              <div className="finding-action"><ArrowRight size={16} /><span>{finding.suggested_action}</span></div>
            </article>
          ))}
        </section>
        <section className="chamber-verdict">
          <div className="verdict-heading">
            <span><ShieldCheck size={20} /> Chamber verdict</span>
            <div><b>Rs {money(analysis.monthly_surplus)}</b> monthly surplus<i /><b>Rs {money(analysis.goal_gap)}</b> goal gap</div>
          </div>
          <h3>{analysis.verdict.monthly_summary}</h3>
          <p>{analysis.verdict.trade_off_explanation}</p>
          <div className="scenario-callout">
            <div><span>TRY IT WITHOUT CHANGING YOUR PLAN</span><strong>{analysis.verdict.suggested_whatif_scenario}</strong></div>
            <button className="primary" onClick={simulate}>Simulate in What-if <ArrowRight size={17} /></button>
          </div>
        </section>
      </>}
    </div>
  );
}
