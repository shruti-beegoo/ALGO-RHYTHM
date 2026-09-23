# Trustline

A locally runnable financial-goal planning prototype inspired by **Trustline — Core Features, Side Features, Future Potential & WOW Factors**.

**AI explains. Code calculates. You decide.**

## Run on localhost

The complete app is on `integration/local-demo`, currently checked out. Nothing has been pushed to GitHub; `main` is unchanged.

On this Windows machine:

```powershell
.\start-local.cmd
```

Open the localhost URL printed in the terminal (normally **http://127.0.0.1:5173**). Stop with **Ctrl+C**. The launcher uses the project-local Node runtime if present; otherwise install Node.js 22 LTS.

On another machine with Node.js 22 installed:

```sh
npm ci
npm run dev
```

## What you can test

- Responsive dashboard with progress cards and monthly capacity.
- Create, edit, delete and reorder goals. Priorities determine savings allocation.
- Income, spending categories and a protected monthly reserve.
- Life Map, goal conflicts, milestones, Safe/Balanced/Fast pathways and goal rescue.
- What-if experiments, income shocks, emergency withdrawals, price-change assumptions and true-cost allowances.
- SmartMatch sample catalogue with filters and whole-plan comparison.
- AI Chamber and coach **rule-based explanation demo**, with preview-before-apply spending scenarios.
- Future Twin, low/base/high price scenarios, Butterfly Effect, Can I Buy This, Time Price Tag, financial airbag, reverse goal discovery, Goal DNA and downloadable/printable Reality Receipt.
- Text listing capture with mandatory confirmation; lightweight pocket-money KidsMode.
- A roadmap that clearly separates future integrations from working local features.

## Data and scope

The app starts with synthetic Mauritius/MUR figures. Guest data lives in React memory and resets on reload. **Save on device** opts into browser localStorage; clicking **Saved on device** removes that stored copy and returns to guest mode. Browser storage is not encrypted and is not an account or cloud backup.

This is a **React + TypeScript frontend prototype**, not a deployed financial service. No FastAPI backend, database, authentication, connected AI model, bank feeds, live merchants, OCR or payments are implemented. The reference's production architecture and future services are documented as follow-up work rather than simulated as real integrations.

Goal capture accepts pasted text and .txt files; it does not parse screenshots or PDFs. The first Rs/MUR price found must be reviewed. KidsMode is a separate temporary practice flow.

## Financial model

All authoritative arithmetic lives in `src/engine.ts`, independent from explanation text.

- Expenses = daily living + commitments + mobility + wellbeing.
- Capacity = max(0, income − expenses − protected monthly reserve).
- Planning target = (sticker price + total ownership allowance) × (1 + annual price-change rate / 100)^(months / 12).
- Required monthly saving = max(0, planning target − goal savings) / months.
- Allocations are capped by available capacity in the user's priority order.
- Projected completion searches month-by-month, recalculating price at each date, up to 600 months. No fit is reported if that horizon is exceeded.
- Current allocations stay constant in the Life Map; there is no automatic rollover after another goal completes.
- Safe/Balanced/Fast redistribute capacity in proportion to current requirements to propose feasible deadlines. Safe retains 20% additional headroom. Fast includes the explicitly chosen daily-living reduction.
- No savings interest, investment return, forecast certainty, debt financing or account balances are implied.
- True cost is a **single user-editable total allowance**, not a recurring monthly expense. The entire target including this allowance receives the price-change assumption.

## Local branch workflow

Feature branches are **stacked**: each starts from the preceding feature. Each local commit adds its feature module. Final wiring, formatting and cross-feature tests live on `integration/local-demo`. Use that branch for the complete experience; see [BRANCHES.md](BRANCHES.md) for the sequence.

No pushes, remote branches, PRs or merges into main have been made. Local commits exist to preserve the requested branch implementations. When you are ready, review the code and decide how to publish.

## Validation

```sh
npm run build
npm test
npm audit
```

The test suite covers deterministic calculations and app interactions. Desktop/mobile breakpoints and accessible labels are implemented. Automated browser visual review could not run because no browser was available through this session's browser tools; please inspect the localhost app on desktop and mobile before publishing.

## Demo walkthrough

1. Explore the overview, then open My goals.
2. Edit a target, add a new dream, and reorder priorities.
3. Open Life Map to see a conflict and the allocation behind it.
4. Compare Safe/Balanced/Fast paths, or use a smaller rescue target.
5. Preview a SmartMatch alternative and inspect the recalculated Life Map.
6. Run the Chamber analysis; simulate a spending change before applying.
7. Experiment in What-if Lab, then export a Reality Receipt from Future & insights.
8. Try Goal capture and KidsMode.

## Source and credits

Product reference: user-supplied Trustline blueprint, ALGO-RHYTHM / Fintech Hackathon 2026. The previous repository README described GoalPath AI; this prototype adopts the supplied Trustline product direction.

React, TypeScript, Vite, Lucide React icons, Vitest, Testing Library, jsdom and Prettier are open-source dependencies, with versions locked in package-lock.json. DM Sans and Manrope are served by Google Fonts when online, with local sans-serif fallbacks. The landscape artwork is original CSS/SVG, with no stock-image dependency.
