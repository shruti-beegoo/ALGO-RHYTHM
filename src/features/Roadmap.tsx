import { ArrowUpRight, CheckCircle2, Clock3 } from "lucide-react";
import { Panel, SectionTitle } from "../ui";
const future = [
  [
    "Live merchant marketplace",
    "Verified prices, availability and clearly labeled sponsored offers.",
  ],
  [
    "Insurance comparison",
    "Coverage-aware comparisons using current, verified offers.",
  ],
  [
    "Bank & mobile-money connections",
    "Permissioned transaction feeds and a secure authenticated backend.",
  ],
  [
    "Permissioned goal wallet",
    "User-approved allocation limits, frequencies and audit trails.",
  ],
  [
    "Economic forecasting",
    "Dated category data, backtesting and uncertainty ranges.",
  ],
  [
    "Family & shared goals",
    "Multiple participants with explicit access and contribution controls.",
  ],
  [
    "Community savings / Sit",
    "Savings circles with permissions, accounting and auditability.",
  ],
  [
    "Full mobile app",
    "A mobile client sharing the same authoritative financial services.",
  ],
  [
    "Guardian controls",
    "Linked allowances and privacy-aware educational challenges.",
  ],
  [
    "Partner ecosystem",
    "Merchant, travel and education integrations grounded in financial fit.",
  ],
  [
    "Goal dependencies",
    "User-confirmed relationships between goals and future income.",
  ],
  [
    "Connected AI & goal scanner",
    "A real model provider, screenshot OCR and PDF extraction with confirmation.",
  ],
];
export default function Roadmap() {
  return (
    <>
      <SectionTitle
        eyebrow="BUILT TO GROW WITH YOUR LIFE"
        title="A clear view of what's next"
        description="The core journey works locally. External services and advanced modelling belong in the next chapter."
      />
      <div className="notice green">
        <CheckCircle2 size={18} />
        <span>
          Available now: goal planning, priorities, Life Map, conflicts, reserve
          protection, pathways, rescue, what-if scenarios, sample SmartMatch,
          rule-based explanations, future tools, text goal capture and KidsMode.
        </span>
      </div>
      <div className="three-col roadmap-grid">
        {future.map(([title, description]) => (
          <Panel key={title}>
            <span className="pill warm">
              <Clock3 size={11} /> Future integration
            </span>
            <h3>{title}</h3>
            <p>{description}</p>
          </Panel>
        ))}
      </div>
      <Panel>
        <SectionTitle title="The prototype's boundaries" />
        <p className="muted">
          This React + TypeScript app runs locally. Deterministic calculations
          live in a shared, tested module. Data remains in the current browser
          session unless you choose Save on device. There is no authentication,
          server database, bank connection, live merchant feed or AI provider.
          Device storage is not an encrypted vault. A production release needs
          an authenticated backend, server-side validation and an appropriate
          data architecture.
        </p>
        <p className="muted" style={{ marginTop: 15 }}>
          Product reference: Trustline — Core Features, Side Features, Future
          Potential & WOW Factors, supplied by the user. Sample data, catalogue
          items and all market assumptions are illustrative.
        </p>
        <span className="eyebrow" style={{ marginTop: 20 }}>
          AI EXPLAINS. CODE CALCULATES. YOU DECIDE. <ArrowUpRight size={15} />
        </span>
      </Panel>
    </>
  );
}
