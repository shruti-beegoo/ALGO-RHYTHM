import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Bike, Coins, Heart, PiggyBank, Sparkles, Star, Wallet } from "lucide-react";
import { completion } from "../engine";
import { api } from "../api";
import { money, type Goal } from "../types";
import { NumberField, Panel, type FeatureProps } from "../ui";
import Capture from "./Capture";

type KidsResult = {
  weeklySave: number;
  weeklySpend: number;
  weeklyShare: number;
  months: number | null;
  progress: number;
};

export default function Kids(props: FeatureProps) {
  const { token } = props;
  const formRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("My new bicycle"),
    [target, setTarget] = useState(6000),
    [saved, setSaved] = useState(1500),
    [allowance, setAllowance] = useState(300),
    [savePct, setSavePct] = useState(60),
    [sharePct, setSharePct] = useState(10),
    [result, setResult] = useState<KidsResult | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const weeklySave = allowance * savePct / 100;
  const weeklyShare = allowance * sharePct / 100;
  const weeklySpend = Math.max(0, allowance - weeklySave - weeklyShare);
  const goal: Goal = { id: "kids", name, category: "Other", target, saved, months: 12, priority: 1, extras: 0, annualRate: 0 };
  const localMonths = completion(goal, weeklySave * 52 / 12);
  const values = result ?? { weeklySave, weeklySpend, weeklyShare, months: localMonths, progress: Math.min(100, saved / Math.max(1, target) * 100) };
  useEffect(() => setResult(null), [allowance, savePct, saved, sharePct, target]);
  const calculate = async () => {
    setBusy(true);
    setError("");
    try {
      setResult(await api<KidsResult>("/tools/kids/calculate", token, {
        target, saved, weekly_allowance: allowance, save_percent: savePct, share_percent: sharePct,
      }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return <div className="dream-studio">
    <div className="dream-studio-title">
      <div><span className="eyebrow">LITTLE SAVERS. BIG DREAMS.</span><h1>A little wish. A bright future.</h1><p>Choose a dream. Make room for it each week.</p></div>
      <button className="primary" onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth" })}>+ Add my wish</button>
    </div>

    <section className="kids-hero">
      <div className="kids-hero-copy">
        <span className="kids-label"><Sparkles size={13} /> MY SAVINGS ADVENTURE</span>
        <h2>Big dreams start<br />with small steps.</h2>
        <p>A bicycle, a book, a new adventure.<br />What will you save for?</p>
        <button onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth" })}>Choose my wish <span>+</span></button>
      </div>
      <div className="kids-piggy-art" aria-hidden="true">
        <span className="kids-coin one">Rs</span><span className="kids-coin two">Rs</span>
        <Star className="kids-star one" /><Star className="kids-star two" />
        <div><PiggyBank /></div>
      </div>
    </section>

    <section className="kids-weekly-card">
      <div><span className="eyebrow">MY WEEKLY SAVINGS</span><PiggyBank size={19} /></div>
      <strong>{money(values.weeklySave)} <small>/ week</small></strong>
      <p>Little steps towards {name || "my wish"}</p>
      <div className="kids-mini-progress"><span style={{ width: values.progress + "%" }} /></div>
      <div className="data-row"><span>Already in my jar</span><b>{money(saved)}</b></div>
      <div className="data-row"><span>Still to save</span><b>{money(Math.max(0, target - saved))}</b></div>
    </section>

    <div className="kids-practice-note"><Heart size={16} /> A safe practice space. Your family plan stays unchanged.</div>

    <div className="kids-workspace" ref={formRef}>
      <Panel className="kids-form-card">
        <span className="eyebrow">MY WISH</span><h2>What would you love to save for?</h2>
        <label className="field"><span>My dream</span><input maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="form-grid"><NumberField label="It costs (Rs)" min={1} value={target} onChange={(v) => setTarget(Math.max(1, v))} /><NumberField label="Already saved (Rs)" value={saved} onChange={(v) => setSaved(Math.max(0, v))} /></div>
        <NumberField label="Weekly pocket money (Rs)" value={allowance} onChange={(v) => setAllowance(Math.max(0, v))} />
        <div className="range-label"><span>Save for my dream</span><strong>{savePct}%</strong></div>
        <input aria-label="Percentage to save" type="range" min={0} max={100 - sharePct} step={5} value={savePct} onChange={(e) => setSavePct(+e.target.value)} />
        <div className="range-label"><span>Share with others</span><strong>{sharePct}%</strong></div>
        <input aria-label="Percentage to share" type="range" min={0} max={100 - savePct} step={5} value={sharePct} onChange={(e) => setSharePct(+e.target.value)} />
        {error && <div className="notice" role="alert">{error}</div>}
        <button className="primary" disabled={busy} onClick={() => void calculate()}>{busy ? "Checking…" : "Check my plan"}</button>
      </Panel>

      <Panel className="kids-jar-card">
        <span className="eyebrow">MY DREAM JAR</span><h2>{name || "My next adventure"}</h2>
        <div className="kids-jar" style={{ "--fill": values.progress + "%" } as CSSProperties}><strong>{Math.round(values.progress)}%</strong></div>
        <div className="kids-split">
          {[[PiggyBank, "Save", values.weeklySave], [Wallet, "Spend", values.weeklySpend], [Heart, "Share", values.weeklyShare]].map(([Icon, label, value]) => { const I = Icon as typeof Coins; return <div key={label as string}><I size={20} /><span>{label as string}</span><strong>{money(value as number)}</strong></div>; })}
        </div>
        <div className="chat-answer">{saved >= target ? "Your dream jar is full!" : values.months === null ? "Move a little pocket money to Save to begin." : `Keep going — about ${values.months} months to your wish.`}</div>
      </Panel>
    </div>

    <section className="capture-studio" id="goal-capture"><div className="capture-studio-icon"><Bike /><Sparkles /></div><Capture {...props} compact /></section>
  </div>;
}
