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
  UsersRound,
  Landmark,
  HandCoins,
  CandlestickChart,
  ReceiptText,
  Dumbbell,
  Tv,
  Wifi,
  CircleDollarSign,
  PieChart,
  HeartHandshake,
  Building2,
  Moon,
  Sun,
} from "lucide-react";

type LandingProps = {
  onLogin: () => void;
  onGuest: () => void;
  dark: boolean;
  onTheme: () => void;
};

function FinanceArtwork() {
  return (
    <div
      className="landing-art"
      aria-label="AI-assisted financial planning illustration"
    >
      <div className="art-orbit orbit-one" />
      <div className="art-orbit orbit-two" />
      <div className="art-glow" />
      <div className="art-card art-balance">
        <span>Monthly clarity</span>
        <strong>Rs 18,000</strong>
        <small>
          <TrendingUp size={13} /> available to plan
        </small>
      </div>
      <div className="art-card art-ai">
        <span className="art-icon">
          <BrainCircuit size={22} />
        </span>
        <div>
          <strong>AI Coach</strong>
          <small>Explains every trade-off</small>
        </div>
      </div>
      <div className="art-card art-goal">
        <Target size={20} />
        <div>
          <strong>Your next goal</strong>
          <span>
            <i />
          </span>
          <small>67% closer</small>
        </div>
      </div>
      <div className="art-phone">
        <div className="phone-speaker" />
        <div className="phone-screen">
          <div className="phone-brand">
            <span>t↗</span> trustline.
          </div>
          <p>Good morning</p>
          <h3>Your money has a direction.</h3>
          <div className="phone-stat">
            <small>Available this month</small>
            <strong>Rs 18,000</strong>
          </div>
          <div className="phone-actions">
            <span>
              <PiggyBank size={18} />
              Save
            </span>
            <span>
              <Bot size={18} />
              Ask AI
            </span>
          </div>
          <div className="phone-goal">
            <Target size={17} />
            <div>
              <b>Education goal</b>
              <i />
            </div>
            <em>72%</em>
          </div>
          <div className="phone-goal">
            <WalletCards size={17} />
            <div>
              <b>Emergency fund</b>
              <i />
            </div>
            <em>48%</em>
          </div>
        </div>
      </div>
      <span className="coin coin-one">₨</span>
      <span className="coin coin-two">
        <Sparkles size={18} />
      </span>
      <span className="coin coin-three">
        <BarChart3 size={18} />
      </span>
    </div>
  );
}

export default function Landing({ onLogin, onGuest, dark, onTheme }: LandingProps) {
  return (
    <div className="landing-page">
      <header className="landing-nav">
        <a className="landing-logo" href="#home" aria-label="Trustline home">
          <span>t↗</span> TRUSTLINE
        </a>
        <nav aria-label="Homepage navigation">
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#how">How it works</a>
        </nav>
        <div className="landing-nav-actions">
          <button className="landing-theme-toggle" onClick={onTheme} aria-label={dark ? "Use light mode" : "Use dark mode"}>
            {dark ? <Sun size={17} /> : <Moon size={17} />}
            <span>{dark ? "Light" : "Dark"}</span>
          </button>
          <button className="landing-login" onClick={onLogin}>
            Login <ArrowRight size={15} />
          </button>
        </div>
      </header>

      <main id="home" className="landing-hero">
        <section className="landing-copy">
          <span className="landing-kicker">
            <Sparkles size={14} /> FINANCE, MADE HUMAN
          </span>
          <h1>
            Your money.
            <br />
            <em>Your future.</em>
            <br />
            One clear path.
          </h1>
          <p>
            Plan meaningful goals, understand every trade-off and move forward
            with an AI financial companion built around your choices.
          </p>
          <div className="landing-actions">
            <button className="landing-cta" onClick={onLogin}>
              Start your journey <ArrowRight size={17} />
            </button>
            <a className="landing-overview-button" href="#overview">
              Overview <ChevronDown size={17} />
            </a>
          </div>
          <button className="landing-demo-link" onClick={onGuest}>
            or explore the demo as a guest <ArrowRight size={13} />
          </button>
          <div className="landing-trust">
            <span>
              <ShieldCheck size={16} /> Your choices stay yours
            </span>
            <span>
              <Check size={16} /> Clear before clever
            </span>
          </div>
        </section>
        <FinanceArtwork />
      </main>

      <section
        id="features"
        className="landing-features"
        aria-label="Trustline principles"
      >
        <article>
          <span>
            <Target />
          </span>
          <div>
            <strong>Plan what matters</strong>
            <p>
              Turn the life you imagine into goals you can understand and
              adjust.
            </p>
          </div>
        </article>
        <article>
          <span>
            <BrainCircuit />
          </span>
          <div>
            <strong>Ask with confidence</strong>
            <p>
              AI explains your options while verified code handles the
              calculations.
            </p>
          </div>
        </article>
        <article>
          <span>
            <LockKeyhole />
          </span>
          <div>
            <strong>Decide for yourself</strong>
            <p>
              Preview every change before anything touches your financial plan.
            </p>
          </div>
        </article>
      </section>

      <section id="overview" className="product-overview">
        <div className="overview-intro">
          <div>
            <span className="landing-kicker">
              <Sparkles size={14} /> EVERYTHING IN ONE CLEAR VIEW
            </span>
            <h2>What is Trustline?</h2>
          </div>
          <p>
            Trustline is your shared financial home: a calm place to understand
            everyday spending, plan meaningful goals and see how every
            commitment fits together. It turns scattered money decisions into
            one picture you can discuss, adjust and act on.
          </p>
        </div>

        <div className="overview-grid">
          <article className="overview-card budget-card">
            <div className="overview-icon">
              <PieChart />
            </div>
            <span className="overview-number">01</span>
            <h3>A budget built around real life</h3>
            <p>
              Separate needs from wants, protect a monthly reserve and decide
              what can safely go toward the future without removing every small
              joy.
            </p>
            <div
              className="mini-budget"
              aria-label="Example needs and wants budget"
            >
              <span>
                <i className="needs" /> Needs <b>62%</b>
              </span>
              <span>
                <i className="wants" /> Wants <b>18%</b>
              </span>
              <span>
                <i className="future" /> Future <b>20%</b>
              </span>
            </div>
          </article>
          <article className="overview-card">
            <div className="overview-icon">
              <WalletCards />
            </div>
            <span className="overview-number">02</span>
            <h3>Know where your money goes</h3>
            <p>
              Bring income, recurring commitments and daily expenses into a
              simple monthly view. See what is available before making another
              promise.
            </p>
            <div className="overview-visual-bars">
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          </article>
          <article className="overview-card">
            <div className="overview-icon">
              <UsersRound />
            </div>
            <span className="overview-number">03</span>
            <h3>Plan together, fairly</h3>
            <p>
              Coordinate with a partner, friends or family. Make equal
              contributions visible, share expenses and keep everyone clear on
              what has been paid.
            </p>
            <div className="people-row">
              <span>AM</span>
              <span>JL</span>
              <span>SK</span>
              <b>
                <HeartHandshake size={18} /> Equal split
              </b>
            </div>
          </article>
          <article className="overview-card">
            <div className="overview-icon">
              <Target />
            </div>
            <span className="overview-number">04</span>
            <h3>Set goals and follow the journey</h3>
            <p>
              Create a target, choose a timeline and track every contribution.
              Trustline shows progress and explains when one goal puts pressure
              on another.
            </p>
            <div className="overview-progress">
              <span>
                <b>Emergency fund</b>
                <em>72%</em>
              </span>
              <i>
                <b />
              </i>
            </div>
          </article>
        </div>

        <div className="money-hub">
          <div className="hub-copy">
            <span className="landing-kicker">YOUR COMPLETE MONEY PICTURE</span>
            <h2>Accounts, borrowing and growth—together.</h2>
            <p>
              Trustline is designed to give every part of your financial life a
              place. See balances, understand what you owe and keep long-term
              investments connected to the goals they support.
            </p>
            <small>
              Bank connections and live investment feeds require future provider
              integrations. The current app uses information you enter and
              verify.
            </small>
          </div>
          <div className="hub-cards">
            <article>
              <span>
                <Landmark />
              </span>
              <div>
                <small>Bank accounts</small>
                <strong>Every balance, one view</strong>
                <p>Current, savings and shared accounts.</p>
              </div>
            </article>
            <article>
              <span>
                <HandCoins />
              </span>
              <div>
                <small>Loans</small>
                <strong>Know the full commitment</strong>
                <p>Amounts, repayments and timelines.</p>
              </div>
            </article>
            <article>
              <span>
                <CandlestickChart />
              </span>
              <div>
                <small>Investments</small>
                <strong>Connect growth to purpose</strong>
                <p>Track what each investment is for.</p>
              </div>
            </article>
          </div>
        </div>

        <div className="collaboration-section">
          <div
            className="collaboration-art"
            aria-label="Shared household expense illustration"
          >
            <div className="shared-wallet">
              <UsersRound size={28} />
              <strong>Home together</strong>
              <small>3 contributors</small>
            </div>
            <div className="shared-expense">
              <Building2 size={18} />
              <span>
                <b>Rent & utilities</b>
                <small>Everyone contributed equally</small>
              </span>
              <em>
                <Check size={15} /> Settled
              </em>
            </div>
            <div className="contribution-line">
              <span>AM</span>
              <i />
              <b>Rs 8,000</b>
            </div>
            <div className="contribution-line">
              <span>JL</span>
              <i />
              <b>Rs 8,000</b>
            </div>
            <div className="contribution-line">
              <span>SK</span>
              <i />
              <b>Rs 8,000</b>
            </div>
          </div>
          <div className="collaboration-copy">
            <span className="landing-kicker">MONEY WORKS BETTER TOGETHER</span>
            <h2>Shared plans without awkward spreadsheets.</h2>
            <p>
              Create a clear space for household expenses, trips, gifts or
              family goals. Everyone can understand their equal contribution,
              see the shared total and handle expenses with less confusion.
            </p>
            <ul>
              <li>
                <Check size={15} /> Equal or custom contribution views
              </li>
              <li>
                <Check size={15} /> Shared expense responsibilities
              </li>
              <li>
                <Check size={15} /> Progress everyone can understand
              </li>
            </ul>
          </div>
        </div>

        <div className="subscriptions-section">
          <div className="subscriptions-copy">
            <span className="landing-kicker">
              <ReceiptText size={14} /> RECURRING COSTS, MADE VISIBLE
            </span>
            <h2>All your subscriptions. One monthly total.</h2>
            <p>
              Keep gym plans, memberships, streaming services and digital tools
              together. See the true monthly cost and decide which subscriptions
              still deserve a place in your budget.
            </p>
            <small>Illustrative preview</small>
          </div>
          <div className="subscription-panel">
            <div className="subscription-head">
              <span>
                <small>Monthly subscriptions</small>
                <strong>Rs 2,049</strong>
              </span>
              <CircleDollarSign size={27} />
            </div>
            <div className="subscription-row">
              <span className="sub-icon gym">
                <Dumbbell />
              </span>
              <div>
                <strong>Gym membership</strong>
                <small>Health & wellbeing</small>
              </div>
              <b>Rs 1,200</b>
            </div>
            <div className="subscription-row">
              <span className="sub-icon stream">
                <Tv />
              </span>
              <div>
                <strong>Streaming service</strong>
                <small>Entertainment</small>
              </div>
              <b>Rs 499</b>
            </div>
            <div className="subscription-row">
              <span className="sub-icon digital">
                <Wifi />
              </span>
              <div>
                <strong>Digital membership</strong>
                <small>Learning & tools</small>
              </div>
              <b>Rs 350</b>
            </div>
            <div className="subscription-total">
              <span>Estimated yearly total</span>
              <strong>Rs 24,588</strong>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="landing-story">
        <div>
          <span className="landing-kicker">SMALL STEPS. REAL MOMENTUM.</span>
          <h2>A calmer way to think about money.</h2>
        </div>
        <p>
          From an emergency fund to a new chapter, Trustline helps you see how
          today’s decisions connect to tomorrow’s possibilities.
        </p>
        <a href="#home">
          Back to the beginning <ChevronDown size={16} />
        </a>
      </section>
    </div>
  );
}
