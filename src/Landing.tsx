import {
  ArrowRight,
  BarChart3,
  Bot,
  BrainCircuit,
  Check,
  ChevronDown,
  LockKeyhole,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  WalletCards,
} from "lucide-react";

type LandingProps = {
  onLogin: () => void;
  onGuest: () => void;
};

function FinanceArtwork() {
  return (
    <div className="landing-art" aria-label="AI-assisted financial planning illustration">
      <div className="art-orbit orbit-one" />
      <div className="art-orbit orbit-two" />
      <div className="art-glow" />
      <div className="art-card art-balance">
        <span>Monthly clarity</span>
        <strong>Rs 18,000</strong>
        <small><TrendingUp size={13} /> available to plan</small>
      </div>
      <div className="art-card art-ai">
        <span className="art-icon"><BrainCircuit size={22} /></span>
        <div><strong>AI Coach</strong><small>Explains every trade-off</small></div>
      </div>
      <div className="art-card art-goal">
        <Target size={20} />
        <div><strong>Your next goal</strong><span><i /></span><small>67% closer</small></div>
      </div>
      <div className="art-phone">
        <div className="phone-speaker" />
        <div className="phone-screen">
          <div className="phone-brand"><span>t↗</span> trustline.</div>
          <p>Good morning</p>
          <h3>Your money has a direction.</h3>
          <div className="phone-stat"><small>Available this month</small><strong>Rs 18,000</strong></div>
          <div className="phone-actions">
            <span><PiggyBank size={18} />Save</span><span><Bot size={18} />Ask AI</span>
          </div>
          <div className="phone-goal"><Target size={17} /><div><b>Education goal</b><i /></div><em>72%</em></div>
          <div className="phone-goal"><WalletCards size={17} /><div><b>Emergency fund</b><i /></div><em>48%</em></div>
        </div>
      </div>
      <span className="coin coin-one">₨</span>
      <span className="coin coin-two"><Sparkles size={18} /></span>
      <span className="coin coin-three"><BarChart3 size={18} /></span>
    </div>
  );
}

export default function Landing({ onLogin, onGuest }: LandingProps) {
  return (
    <div className="landing-page">
      <header className="landing-nav">
        <a className="landing-logo" href="#home" aria-label="Trustline home"><span>t↗</span> TRUSTLINE</a>
        <nav aria-label="Homepage navigation">
          <a href="#home">Home</a><a href="#features">Features</a><a href="#how">How it works</a>
        </nav>
        <button className="landing-login" onClick={onLogin}>Login <ArrowRight size={15} /></button>
      </header>

      <main id="home" className="landing-hero">
        <section className="landing-copy">
          <span className="landing-kicker"><Sparkles size={14} /> FINANCE, MADE HUMAN</span>
          <h1>Your money.<br /><em>Your future.</em><br />One clear path.</h1>
          <p>Plan meaningful goals, understand every trade-off and move forward with an AI financial companion built around your choices.</p>
          <div className="landing-actions">
            <button className="landing-cta" onClick={onLogin}>Start your journey <ArrowRight size={17} /></button>
            <button className="landing-guest" onClick={onGuest}>Explore the demo</button>
          </div>
          <div className="landing-trust">
            <span><ShieldCheck size={16} /> Your choices stay yours</span>
            <span><Check size={16} /> Clear before clever</span>
          </div>
        </section>
        <FinanceArtwork />
      </main>

      <section id="features" className="landing-features" aria-label="Trustline features">
        <article><span><Target /></span><div><strong>Plan what matters</strong><p>Turn the life you imagine into goals you can understand and adjust.</p></div></article>
        <article><span><BrainCircuit /></span><div><strong>Ask with confidence</strong><p>AI explains your options while verified code handles the calculations.</p></div></article>
        <article><span><LockKeyhole /></span><div><strong>Decide for yourself</strong><p>Preview every change before anything touches your financial plan.</p></div></article>
      </section>

      <section id="how" className="landing-story">
        <div><span className="landing-kicker">SMALL STEPS. REAL MOMENTUM.</span><h2>A calmer way to think about money.</h2></div>
        <p>From an emergency fund to a new chapter, Trustline helps you see how today’s decisions connect to tomorrow’s possibilities.</p>
        <a href="#home">Discover your path <ChevronDown size={16} /></a>
      </section>
    </div>
  );
}
