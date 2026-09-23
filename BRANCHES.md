# Local feature branches

The current broader-assistant work is on **feature/broader-financial-assistant**; the earlier complete AI integration is preserved on **integration/ai-local-demo**. The original frontend integration is preserved on **integration/local-demo**. These branches and commits are local only.

Branches are stacked in this order. Each feature depends on the earlier foundation and shared engine; they are not independent forks from main. The integration branch wires all screens together, includes the dependency lockfile, and contains final test/formatting fixes.

| Local branch                         | Feature scope                                                               |
| ------------------------------------ | --------------------------------------------------------------------------- |
| feature/app-foundation               | React/TypeScript/Vite, sample data, local launcher                          |
| feature/goal-engine                  | Calculation engine, validation, unit tests                                  |
| feature/dashboard-and-navigation     | Responsive visual system, dashboard, guest workspace, local storage         |
| feature/goal-management              | Goal creation/edit/delete, priorities, true-cost inputs                     |
| feature/financial-profile            | Income, expense categories, protected monthly reserve                       |
| feature/life-map-and-collisions      | Timeline, conflicting allocations, milestone progress                       |
| feature/pathways-and-goal-rescue     | Safe/Balanced/Fast paths and affordable-target rescue                       |
| feature/what-if-and-life-shocks      | Separate scenarios, price assumptions, income/expense shocks                |
| feature/smartmatch-marketplace       | Controlled catalogue, filters, cost comparison and selection                |
| feature/ai-chamber-and-coach         | Five coded specialist perspectives, synthesis, simulate/apply, explanations |
| feature/future-insights-and-receipts | Future Twin, Butterfly Effect, purchase impact, discovery, DNA, receipt     |
| feature/kids-mode                    | Temporary pocket-money Save/Spend/Share practice                            |
| feature/goal-capture                 | Text quotation capture with confirmation                                    |
| feature/future-roadmap               | Explicit future integrations and prototype boundaries                       |
| integration/local-demo               | Complete app wiring, documentation, final validation                        |

Related subfeatures share their parent feature branch. Features designated FUTURE in the reference are roadmap entries, not placeholder integrations or fabricated services.

## Review commands

```sh
git status
git branch --list
git log --oneline --decorate main..integration/local-demo
git diff main...integration/local-demo
```

Switch back to the assembled app with `git switch integration/local-demo`. Do not push until you have reviewed and tested locally.

## Backend and AI continuation

The assembled current version is **integration/ai-local-demo**. The original frontend-only integration remains on integration/local-demo.

| Local branch                    | Additional implementation                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| feature/backend-foundation      | FastAPI, Pydantic, Python financial engine, SQLAlchemy and SQLite workspaces        |
| feature/gemini-coach-api        | Gemini gateway, structured responses, grounding, consent and conversation context   |
| feature/verified-chat-scenarios | Confirmed interpretations, scenario checks, protected fields and version-safe apply |
| feature/contextual-ai-chatbot   | Shared full-page/drawer coach, contextual entry points and backend workspace sync   |
| feature/ai-smartmatch-context   | Shared catalogue and server-calculated alternative costs in chat context            |
| feature/backend-local-setup     | One-command startup, pinned Python dependencies and API-key/database setup docs     |
| integration/ai-local-demo       | Final cross-feature fixes and backend/frontend validation                           |

Backend features are stacked on the original integrated frontend, just like the earlier feature branches. No branch has been pushed.

## Broader assistant update

Current working branch: **feature/broader-financial-assistant**. Adds general financial education with separate context, Python-calculated examples, and confirmed goal creation. Includes the local provider compatibility and Send-button fixes. No push or remote PR has been made.
