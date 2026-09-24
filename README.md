# Trustline

A financial-goal web app with a **React + TypeScript frontend, Python/FastAPI backend, SQLite database and Gemini coach**.

**AI explains. Code calculates. You decide.**

## Start locally

From this project folder in your terminal:

```powershell
.\start-local.cmd
```

Open **http://127.0.0.1:5173**. This starts both services. Keep the terminal open; Ctrl+C stops both. Close older Trustline terminals first if a port is in use.

The project-local Node runtime and Python environment are installed on this machine. On another machine, install Node.js 22 LTS and Python 3.13, then run `npm ci` and `.\setup-backend.cmd`.

The broader financial assistant is being tested locally on **feature/broader-financial-assistant**. The earlier integration is preserved on **integration/ai-local-demo**. Feature work and commits remain local. Nothing has been pushed to GitHub and `main` is unchanged.

## Enable the real chatbot

1. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Add it to `backend/.env`:
   ```dotenv
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-3.5-flash
   AI_TIMEOUT=90
   ```
3. Restart `.\start-local.cmd`.
4. Open **AI Chamber** or **Ask Trustline**, review the sharing checkbox, then send a question.

Never put the key in a frontend file or a `VITE_` variable. `.env` is ignored by Git. Without a key, the financial app works and the coach displays setup instructions; it does not impersonate a live AI.

Full setup, database details and limitations: [backend/README.md](backend/README.md).

## What works

- Create, edit, delete and prioritise goals; track progress and milestones.
- Income, expense categories, protected monthly reserve and deterministic affordability.
- Life Map, goal conflicts, Safe/Balanced/Fast pathways and rescue targets.
- What-if scenarios, price assumptions and one-off life shocks.
- SmartMatch sample catalogue with whole-plan comparisons.
- **A shared Gemini conversation** in AI Chamber and a contextual panel from Goals, Life Map, What-if Lab and SmartMatch.
- **Natural-language scenarios:** review interpreted changes and constraints, verify their financial effect, then explicitly apply.
- **Monthly Chamber synthesis:** one AI response considering daily living, commitments, mobility, wellbeing and goals/safety.
- Current-plan explanations, before/after context, persisted conversation and plan history.
- Future Twin, Butterfly Effect, purchase-time impact, discovery, Goal DNA, Reality Receipt and lightweight KidsMode.
- **Sandbox banking prototype:** fictional account connection with explicit consent, masked account details, editable merchant categories, monthly spending budgets, privacy lock, and disconnect/delete controls. Banking activity contributes to a shared backend spending summary on Overview and Future & insights; goal allocations stay separate from bank balances. No real bank credentials, payments, or transfers are supported.
- Text listing capture with confirmation. Screenshot OCR and PDF scanning are still future work.

## Database and data

**SQLite needs no signup or separate download.** Python creates `backend/data/trustline.db` automatically. Plans, messages, scenarios and snapshots stay in that local file. The browser stores a workspace access token so you can return to the same plan.

This is a local workspace, not a registered user account. Clearing browser storage loses that browser's access token; it does not delete the database. The existing Save on device button creates an additional browser backup, independent of the backend.

Sample figures use Mauritian rupees (MUR). Messages sent to Gemini include financial context after the sharing checkbox is selected. Use synthetic data for testing and review Google's terms before using personal information.

PostgreSQL is the planned database for a shared deployment. No cloud database or billing account is required or created for local testing.

## Calculation rules

Python validates and calculates authoritative saved-plan and AI-scenario results. Browser calculations support immediate unsaved previews and are parity-tested against Python.

- Expenses = daily living + commitments + mobility + wellbeing.
- Capacity = max(0, income − expenses − monthly protected reserve).
- Planning target = (sticker price + total ownership allowance) × (1 + annual price-change rate / 100)^(months / 12).
- Monthly requirement = max(0, planning target − goal savings) / months.
- Savings are allocated in the user's priority order without exceeding capacity.
- Projected completion recomputes future price month-by-month, up to 600 months.
- No investment return or automatic contribution rollover is assumed.
- Safe/Balanced/Fast paths redistribute capacity to propose deadlines; no path changes the protected reserve automatically.

AI proposes and explains. It does not write directly to the database or perform authoritative calculations. A mathematically checked scenario may still have a funding gap, which is shown explicitly. User-confirmed deadline constraints are validated in code.

## Validation

```powershell
npm run build
npm test
.\.venv\Scripts\python.exe -m pytest backend/tests -q
npm audit
```

Provider tests use mocked HTTP responses. A live Gemini response still requires your API key. Browser visual automation was unavailable in this session; inspect the responsive layout on localhost before publishing.

## Local branches

See [BRANCHES.md](BRANCHES.md). Branches are stacked; related subfeatures share a feature branch. The assembled current app is `integration/ai-local-demo`; `integration/local-demo` preserves the earlier frontend prototype. Local commits preserve the work. No remote branches, pushes or PRs have been created.

## References and credits

Product references: the user-supplied **Trustline Core Features / Future Features / WOW Factors** and **Trustline AI, Web Technologies & FinTech Innovation Blueprint**.

React, TypeScript, Vite, Lucide, FastAPI, Pydantic, SQLAlchemy, HTTPX, pytest, Vitest, Testing Library, jsdom and Prettier are open-source dependencies. Versions are captured in package-lock.json and backend/requirements.lock.txt. The Gemini integration uses Google's documented REST API; the configured model can be changed in backend/.env. Google Fonts supplies DM Sans and Manrope when online. The landscape artwork is CSS/SVG.

## Local accounts

The login and signup forms connect to FastAPI through `POST /api/login` and `POST /api/signup` (also exposed directly as `/login` and `/signup` on port 8000). Signup creates a user and persistent financial workspace in SQLite. Passwords are stored as salted PBKDF2-SHA256 hashes. Login restores the saved workspace and rotates its access token. “Remember me” keeps access in browser local storage; otherwise it lasts for the browser tab. Signing out removes the browser tokens. Guest mode creates an anonymous workspace without an account.

## Broader financial assistant

Ask Trustline defaults to **General financial questions**: budgeting, saving habits, borrowing, insurance, investing concepts and app guidance. This mode sends only the question and recent general chat to Gemini, excluding saved plan figures and personal planning history. Anything you type yourself is shared when you tick the checkbox. Switching perspective resets consent.

Choose **Planning coach** under Perspective to use saved figures or create a goal. For example, ask ?Create a laptop goal for Rs 30,000 in 12 months.? Review the proposed details, choose **Confirm interpretation & verify**, then **Apply these changes**. Missing details trigger follow-up questions. A new goal starts with zero savings, no extras or inflation assumption and lowest priority; edit those in My goals.

For an educational calculation, specify the initial amount, nominal annual rate and duration. Savings examples can also include a monthly deposit. Python computes compound growth, loan repayments and savings balances, showing the inputs and assumptions. These illustrations exclude fees, tax and inflation; they are not product quotes or guaranteed returns.

Current rates, product rankings, news and current legal/tax rules are not connected to a live source. The assistant explains that limitation instead of claiming it has looked them up. This remains a development app, not professional financial advice.

No new API key or database setup is needed. After backend changes, stop the terminal with Ctrl+C, run `.\start-local.cmd`, and refresh the browser.
