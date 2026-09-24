# Trustline backend and Gemini setup

The backend is implemented with **Python + FastAPI + Pydantic + SQLAlchemy**. It uses **SQLite locally** and **Gemini** for structured conversation and scenario proposals.

## What you need to do

1. Open [Google AI Studio API keys](https://aistudio.google.com/apikey) and create a key for your Google project. Follow Google's account/project steps yourself.
2. Open `backend/.env` in VS Code. A blank local file has already been prepared. Set:
   ```dotenv
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-3.5-flash
   AI_TIMEOUT=90
   DATABASE_URL=sqlite:///backend/data/trustline.db
   ```
   Never put the key in a `VITE_` variable, frontend file, screenshot, chat message or Git commit.
3. Stop any previous Trustline terminals with Ctrl+C. From the project root run:
   ```powershell
   .\start-local.cmd
   ```
4. Open **http://127.0.0.1:5173**. The same command starts the frontend and backend. Keep that terminal open.
5. Open AI Chamber or Ask Trustline, review the data-sharing checkbox, and send a question. Restart after changing `.env`.

No database signup or installation is necessary. SQLite is provided with Python; `backend/data/trustline.db` is created automatically. It is ignored by Git. A synthetic live provider request was verified during setup; automated tests use mocked provider responses.

## Banking sandbox

The **Connect bank** page is a sandbox prototype. It never contacts a bank and never requests a bank password, PIN, OTP, CVV, full card number, or real account number. The mock provider is behind a `BankingProvider` interface, so a future Open Banking provider can be added without embedding provider logic in the React views. No real provider is implemented here.

Before connecting a sandbox account, set `BANKING_ENCRYPTION_KEY` in `backend/.env` to a URL-safe base64 encoded 32-byte key. Generate one with:

```powershell
.\.venv\Scripts\python.exe -c "import secrets,base64; print(base64.urlsafe_b64encode(secrets.token_bytes(32)).decode())"
```

The backend encrypts its mock provider token using AES-256-GCM. The account stores only a four digit mask; API responses never include the encrypted token. Banking records and category budgets are scoped to the authenticated workspace, matching the app's existing bearer-token ownership model. Consent is recorded on connection. The sandbox supports fictional banks, editable rule-categorized transactions, monthly category budgets, spending summaries, disconnect, and workspace-level banking data deletion.

Banking requires a second **demo lock** after the existing workspace authentication. Unlock revalidates the active workspace bearer token; the server locks the banking endpoints after five minutes or when the user locks the section. This is a prototype privacy control, not bank authentication or production security. The overview and financial insights use the same backend summary calculation as the banking page. That calculation compares sandbox activity with the existing financial profile and keeps bank balances separate from goal savings; it never transfers money or changes goal allocations. Category budgets are optional demo budgets because the existing financial profile does not define category-level spending limits.

The sandbox endpoints are under `/api/banking`: `/status`, `/unlock`, `/lock`, `/connect`, `/accounts`, `/sync`, `/transactions`, `/transactions/{id}/category`, `/budgets`, `/summary`, `/disconnect`, and `DELETE /data`. `Base.metadata.create_all` creates new tables; the local SQLite startup also applies small additive column migrations to older demo databases. Use `start-local.cmd` from the project root to run both services, then open **http://127.0.0.1:5173**. No real banking credentials should ever be used with this prototype. A real connection would require a vetted Open Banking provider, OAuth consent, managed key storage, compliance review, and professional security testing.

## Reinstalling on another computer

Install Node.js 22 LTS and Python 3.13, then run:

```powershell
npm ci
.\setup-backend.cmd
.\start-local.cmd
```

The setup script creates a project-only `.venv`, installs pinned dependencies from `requirements.lock.txt`, and prepares a blank `.env`. The broad requirements file documents direct dependencies; the lock file reproduces the tested environment.

For separate terminals:

```powershell
.\start-backend.cmd
# In a second terminal, with Node on PATH:
npm run dev
```

API documentation is at **http://127.0.0.1:8000/docs**. Both services bind only to loopback. Vite proxies `/api` to port 8000. Port 5173 is fixed to keep origin checks consistent.

## What is saved and where

| Record     | Purpose                                                                 |
| ---------- | ----------------------------------------------------------------------- |
| Workspaces | Validated current financial plan and its version                        |
| Messages   | User/coach conversation and the facts used for each answer              |
| Scenarios  | Proposed changes, deadline constraints, verification/application status |
| Snapshots  | Plan versions before/after edits and applied scenarios                  |

Each browser gets an opaque workspace token, stored in localStorage. Only its SHA-256 hash is stored in the database. The token is required for workspace, chat, scenario and history requests; scenario IDs alone do not grant access.

This is **persistent local workspace access, not user registration or production authentication**. Keep the same browser and origin to reopen the workspace. Clearing browser storage loses the token and creates a new workspace; it does not remove old database records. A browser backup is separate from the primary local database. Do not use real sensitive financial data in this development build.

## How AI works

1. The backend loads the current plan and recalculates it in Python.
2. It sends the question, a bounded recent conversation, relevant plan context and verified facts to Gemini. SmartMatch adds financially evaluated sample catalogue alternatives.
3. Gemini returns a schema-constrained explanation, an optional clarification, and at most three proposals.
4. Pydantic validates the response. Financial amounts in explanatory prose are inserted from backend-calculated placeholders; unsupported numerical prose is replaced with a neutral reference to the verified cards.
5. A proposal lists its exact changes and deadline rules. **Confirm interpretation & verify** computes a preview without saving the plan.
6. **Apply these changes** revalidates the proposal against the current version and records the new plan and snapshot.

Changes can set, add or subtract approved fields. Relative money changes are calculated by Python, not by the model. The coach cannot edit reserves, wellbeing expenditure or savings balances directly. A purchase can only deduct from an identified goal's existing savings. For an unspecified source of extra savings, the model is instructed to ask a clarification.

A verified scenario can still have a funding gap: the UI distinguishes a computed simulation from a fully funded plan. Deadline constraints are shown for user confirmation and enforced when verifying and applying. Model interpretation is fallible; review that interpretation before confirming.

The AI has no database tools, code execution or direct plan-writing permission. API failures, rate limits, incomplete JSON, missing keys and stale proposals are explicit errors. There is no silent fake-AI fallback.

## Source of financial truth

Python is authoritative for saved plans, chat context, scenario previews and applied results. Dashboard, Goals and Life Map use returned server facts when connected. Browser calculations remain for immediate unsaved/offline experiments and KidsMode. A cross-language test compares the Python engine with TypeScript over funded, unfunded, zero-capacity, high-rate and long-horizon cases.

The existing model uses constant monthly allocations, no investment return, price-change scenarios and a protected monthly reserve. It does not claim to forecast markets or track real bank balances.

## Testing

```powershell
.\.venv\Scripts\python.exe -m pytest backend/tests -q
npm test
npm run build
```

Backend tests cover persistence, access isolation, validation, consent, rate limits, relative changes, deadline protection, stale writes, provider response/error handling, history and Python/TypeScript parity. Frontend tests cover the shared coach, consent, setup errors, user confirmation, application and persistence. Tests use a mocked Gemini transport and never require a key or bill a provider.

## PostgreSQL later

SQLite is appropriate for this single-machine demo. Use **PostgreSQL** when deploying a shared service. SQLAlchemy keeps the storage layer portable, but switching URLs does **not** migrate SQLite data automatically.

PostgreSQL can be installed from [postgresql.org/download](https://www.postgresql.org/download/) or obtained from a managed PostgreSQL provider. Before deployment add real user authentication, HTTPS, managed secrets, migrations, backup/recovery and deployment-level rate limits.

For a locally provisioned PostgreSQL database, install `psycopg[binary]` in the backend environment and set `DATABASE_URL=postgresql+psycopg://user:password@localhost/trustline`. This optional path is not integration-tested here and no PostgreSQL service/account has been created. The local app does not require it.

## Privacy, usage and references

Sending a message shares the displayed plan context with Google. Review [Gemini data-use terms](https://ai.google.dev/gemini-api/terms) before using anything beyond synthetic data. Google's free and paid service terms differ. API usage and quotas are controlled in your Google project; the application also limits chat requests per workspace per minute and bounds request/context sizes.

- [Gemini models](https://ai.google.dev/gemini-api/docs/models)
- [Structured output API contract](https://ai.google.dev/gemini-api/docs/generate-content/structured-output)
- [API key setup](https://ai.google.dev/gemini-api/docs/api-key)
- [FastAPI database guidance](https://fastapi.tiangolo.com/tutorial/sql-databases/)
- Product references: the two user-supplied Trustline blueprints.

## General education and goal creation

`ChatRequest.mode="general"` excludes plan data, snapshots, marketplace context and personal conversation history from Gemini requests. General replies omit financial fact cards and cannot create actionable scenarios even if the provider returns them. Messages persist a mode tag; old untagged messages are treated as personal planning chat. General and personal conversations are separate in the interface.

`AIOutput.examples` contains only bounded inputs for deterministic compound-interest, fixed-rate loan and regular-savings illustrations. Python returns the results and assumptions. All figures are illustrative, using stated inputs rather than live rates. Full Pydantic constraints remain enforced locally, independently of the provider schema.

Personal proposals can include one `new_goals` draft (name, category, target, months). The existing scenario endpoints enforce ownership, current version, verification and explicit application. New goals have server-assigned stable IDs and zero opening savings; duplicate names and the goal-count limit are enforced. No database migration is necessary because scenario payloads are JSON.

Temporary provider HTTP 500/502/503/504 responses are retried once within the original total timeout. Authentication, quota, invalid-request and network-timeout failures are not automatically retried. Persistent provider outages remain explicit errors; the draft is retained for a manual retry. General requests use a smaller response schema without planning proposals.

## Local account authentication

`POST /api/signup` (`/signup` directly on port 8000) validates name, email, password and the initial plan, then creates a user and linked workspace. `POST /api/login` (`/login` directly) verifies the password and rotates the workspace bearer token. Passwords use PBKDF2-SHA256 with a random salt and are never returned to the frontend. Duplicate email, unknown user and incorrect-password responses are explicit.

This is suitable for local testing. Production deployment still needs HTTPS, secure server-side sessions or refresh-token handling, password reset and email verification, database migrations, and deployment-level rate limiting.
