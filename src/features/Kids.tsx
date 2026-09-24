import { useEffect, useState, type CSSProperties } from "react";
import { Sprout, Heart, Wallet, PiggyBank } from "lucide-react";
import { completion } from "../engine";
import { api } from "../api";
import { money, type Goal } from "../types";
import { NumberField, Panel, SectionTitle, type FeatureProps } from "../ui";

type KidsResult = { weeklySave: number; weeklySpend: number; weeklyShare: number; months: number | null; progress: number };

export default function Kids({ token }: FeatureProps) {
  const [name, setName] = useState("My new bicycle"), [target, setTarget] = useState(6000),
    [saved, setSaved] = useState(1500), [allowance, setAllowance] = useState(300),
    [savePct, setSavePct] = useState(60), [sharePct, setSharePct] = useState(10),
    [result, setResult] = useState<KidsResult | null>(null), [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const weeklySave = allowance * savePct / 100, weeklyShare = allowance * sharePct / 100,
    weeklySpend = Math.max(0, allowance - weeklySave - weeklyShare);
  const goal: Goal = { id: "kids", name, category: "Other", target, saved, months: 12, priority: 1, extras: 0, annualRate: 0 };
  const localMonths = completion(goal, weeklySave * 52 / 12);
  useEffect(() => setResult(null), [allowance, savePct, saved, sharePct, target]);
  const values = result ?? { weeklySave, weeklySpend, weeklyShare, months: localMonths, progress: Math.min(100, saved / Math.max(1, target) * 100) };
  const calculate = async () => {
    setBusy(true); setError("");
    try {
      setResult(await api<KidsResult>("/tools/kids/calculate", token, {
        target, saved, weekly_allowance: allowance, save_percent: savePct, share_percent: sharePct,
      }));
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <>
    <SectionTitle eyebrow="LITTLE SAVERS. BIG DREAMS." title="Every little bit gets you closer"
      description="A playful practice space for pocket money, verified by the same backend calculation engine as your main plan." />
    <div className="notice green"><Sprout size={18} /> Only these practice amounts are sent for calculation.</div>
    <div className="two-col">
      <Panel>
        <h3 style={{ marginBottom: 24 }}>What would you love to save for?</h3>
        <label className="field"><span>My dream</span><input maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <NumberField label="It costs (Rs)" min={1} value={target} onChange={(v) => setTarget(Math.max(1, v))} />
        <NumberField label="I've already saved (Rs)" value={saved} onChange={(v) => setSaved(Math.max(0, v))} />
        <NumberField label="My weekly pocket money (Rs)" value={allowance} onChange={(v) => setAllowance(Math.max(0, v))} />
        <div className="range-label"><span>Save for my dream</span><strong>{savePct}%</strong></div>
        <input aria-label="Percentage to save" type="range" min={0} max={100 - sharePct} step={5} value={savePct} onChange={(e) => setSavePct(+e.target.value)} />
        <div className="range-label"><span>Share with others</span><strong>{sharePct}%</strong></div>
        <input aria-label="Percentage to share" type="range" min={0} max={100 - savePct} step={5} value={sharePct} onChange={(e) => setSharePct(+e.target.value)} />
        {error && <div className="notice" role="alert">{error}</div>}
        <button className="primary" disabled={busy} onClick={() => void calculate()}>{busy ? "Checking my plan…" : "Check my pocket-money plan"}</button>
        {result && <div className="notice green">Verified by the Trustline calculation backend.</div>}
      </Panel>
      <Panel>
        <span className="eyebrow" style={{ justifyContent: "center" }}>MY DREAM JAR</span>
        <h2 style={{ textAlign: "center", marginTop: 12 }}>{name || "My next adventure"}</h2>
        <div className="kids-jar" style={{ "--fill": values.progress + "%" } as CSSProperties}><strong>{Math.round(values.progress)}%</strong></div>
        <div className="checkpoints" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
          {[[PiggyBank, "Save", values.weeklySave], [Wallet, "Spend", values.weeklySpend], [Heart, "Share", values.weeklyShare]].map(([Icon, label, value]) => {
            const I = Icon as typeof Sprout;
            return <div className="checkpoint" key={label as string}><I size={20} /><small style={{ display: "block", marginTop: 8 }}>{label as string}</small><strong style={{ fontSize: 15 }}>{money(value as number)}</strong><small>each week</small></div>;
          })}
        </div>
        <div className="chat-answer">{saved >= target ? "You filled your dream jar! Time to celebrate your patience." : values.months === null ? "Even a small amount saved regularly is a start. Move a little pocket money to Save to find a path." : `Keep saving ${money(values.weeklySave)} a week and you could get there in about ${values.months} months. Every little step counts!`}</div>
        <p className="muted" style={{ marginTop: 18 }}>Weekly pocket money is converted using 52 weeks ÷ 12 months. No price growth or interest is assumed.</p>
      </Panel>
    </div>
  </>;
}
