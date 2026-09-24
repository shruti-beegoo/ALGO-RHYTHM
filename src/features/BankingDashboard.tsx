import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft, ArrowUpRight, Banknote, Landmark, LockKeyhole, RefreshCw,
  ShieldCheck, Trash2, Wallet,
} from "lucide-react";
import type { Plan } from "../types";

type Account = {
  id: string; institution_name: string; account_name: string; mask: string;
  currency: string; current_balance: number; connection_status: "connected" | "disconnected";
  consent_given: boolean; last_synced_at: string | null;
};
type Transaction = {
  id: string; account_id: string; date: string; amount: number;
  category: string; merchant_name: string; pending_status: boolean;
};
type Budget = { category: string; budget_amount: number; period: string };
type Summary = {
  period: string; income: number; expenses: number; disposable: number;
  linked_balance: number; budgets: { category: string; budget_amount: number; spent: number; remaining: number }[];
  goal_savings: number; planned_monthly_expenses: number;
  uncapped_spending: { category: string; spent: number }[]; insights: string[]; transaction_count: number;
};
const categories = ["Food", "Groceries", "Transport", "Housing", "Utilities", "Entertainment", "Shopping", "Education", "Health", "Travel", "Savings", "Income", "Other"];

function workspaceToken() {
  return localStorage.getItem("trustline-workspace-token") ?? sessionStorage.getItem("trustline-workspace-token");
}
async function bankingFetch<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = workspaceToken();
  if (!token) throw new Error("Please sign in to your Trustline workspace to use Banking.");
  const response = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 423) throw new Error("Banking data is locked. Unlock it to continue.");
    if (response.status === 401) throw new Error("Your workspace session expired. Reconnect your workspace and try again.");
    throw new Error(typeof result.detail === "string" ? result.detail : "The banking service could not complete that request.");
  }
  return result as T;
}
const money = (amount: number) => `Rs ${Math.abs(amount).toLocaleString("en-MU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const lastSynced = (value: string | null) => value ? new Date(value).toLocaleString() : "Not synced yet";

export default function BankingDashboard({ plan, workspaceToken: activeWorkspaceToken }: { plan: Plan; workspaceToken?: string | null }) {
  const [locked, setLocked] = useState(true);
  const [unlocked, setUnlocked] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [bank, setBank] = useState("");
  const [consent, setConsent] = useState(false);
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const [nextAccounts, nextTransactions, nextBudgets, nextSummary] = await Promise.all([
        bankingFetch<Account[]>("/api/banking/accounts"),
        bankingFetch<Transaction[]>("/api/banking/transactions"),
        bankingFetch<Budget[]>("/api/banking/budgets"),
        bankingFetch<Summary>("/api/banking/summary"),
      ]);
      setAccounts(nextAccounts);
      setTransactions(nextTransactions);
      setBudgets(nextBudgets);
      setSummary(nextSummary);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load banking data.");
      if (cause instanceof Error && cause.message.includes("locked")) {
        setAccounts([]); setTransactions([]); setBudgets([]); setSummary(null);
        setUnlocked(false); setLocked(true);
      }
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    if (!activeWorkspaceToken && !workspaceToken()) return;
    void bankingFetch<{ locked: boolean }>("/api/banking/status").then(status => {
      setLocked(status.locked);
      if (!status.locked) setUnlocked(true);
    }).catch(cause => setError(cause instanceof Error ? cause.message : "Could not check banking status."));
  }, [activeWorkspaceToken]);
  useEffect(() => { if (unlocked) void load(); }, [unlocked, load]);
  useEffect(() => {
    if (!unlocked) return;
    const timer = window.setTimeout(() => { void lockData(); }, 5 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [unlocked]);

  const lockData = async () => {
    try { await bankingFetch("/api/banking/lock", "POST"); } catch { /* Local hiding still takes effect if offline. */ }
    setAccounts([]); setTransactions([]); setBudgets([]); setSummary(null);
    setUnlocked(false); setLocked(true);
  };

  const unlockData = async () => {
    setBusy("unlock"); setError("");
    try {
      await bankingFetch("/api/banking/unlock", "POST");
      setLocked(false); setUnlocked(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not unlock banking data."); }
    finally { setBusy(""); }
  };

  const connect = async () => {
    setBusy("connect"); setError("");
    try {
      const account = await bankingFetch<Account>("/api/banking/connect", "POST", { institution_name: bank, consent_given: true });
      await bankingFetch(`/api/banking/sync?account_id=${encodeURIComponent(account.id)}`, "POST");
      setBank(""); setConsent(false); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "We could not connect the demo bank. Your budget data is unchanged."); }
    finally { setBusy(""); }
  };

  const sync = async (account: Account) => {
    setBusy(`sync:${account.id}`); setError("");
    try {
      await bankingFetch(`/api/banking/sync?account_id=${encodeURIComponent(account.id)}`, "POST");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "We couldn't synchronize transactions right now. Your budget data is still available."); }
    finally { setBusy(""); }
  };

  const categorize = async (transaction: Transaction, category: string) => {
    setBusy(`category:${transaction.id}`);
    try {
      await bankingFetch(`/api/banking/transactions/${encodeURIComponent(transaction.id)}/category`, "PATCH", { category });
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update this category."); }
    finally { setBusy(""); }
  };

  const saveBudget = async (category: string) => {
    const budget_amount = Number(budgetDrafts[category]);
    if (!Number.isFinite(budget_amount) || budget_amount < 0) { setError("Enter a valid monthly budget amount."); return; }
    setBusy(`budget:${category}`);
    try {
      await bankingFetch("/api/banking/budgets", "PUT", { category, budget_amount });
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this budget."); }
    finally { setBusy(""); }
  };

  const disconnect = async (account: Account) => {
    if (!window.confirm(`Disconnect ${account.institution_name}? Existing transactions will remain until you delete banking data.`)) return;
    setBusy(`disconnect:${account.id}`);
    try {
      await bankingFetch(`/api/banking/disconnect?account_id=${encodeURIComponent(account.id)}`, "POST");
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not disconnect this demo bank."); }
    finally { setBusy(""); }
  };

  const deleteData = async () => {
    if (!window.confirm("Permanently delete all connected bank accounts, transactions, and banking budgets for this workspace?")) return;
    setBusy("delete");
    try {
      await bankingFetch("/api/banking/data", "DELETE", { confirm: "DELETE" });
      setAccounts([]); setTransactions([]); setBudgets([]); setSummary(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete banking data."); }
    finally { setBusy(""); }
  };

  return (
    <section className="banking-page">
      <div className="banking-heading"><div><span className="eyebrow">YOUR MONEY, IN ONE PLACE</span><h1>Banking <span>overview</span></h1><p>Sandbox transactions can help you understand your monthly spending.</p></div></div>
      <div className="banking-beta" role="note"><ShieldCheck size={18} /><span><strong>Sandbox banking prototype:</strong> Uses fictional data only. No real bank credentials are requested or stored. This demo is not equivalent to bank security.</span></div>
      {error && <div className="banking-error" role="alert">{error}</div>}

      {locked ? <div className="banking-locked"><div className="banking-lock"><LockKeyhole size={25} /></div><span className="eyebrow">DEMO SECURITY</span><h2>Banking information is locked</h2><p>Unlocking rechecks your active Trustline workspace session. Sensitive banking data hides when you lock this page and automatically locks after five minutes.</p><button className="primary" onClick={() => void unlockData()} disabled={busy === "unlock"}>{busy === "unlock" ? <><span className="banking-spinner light" />Unlocking…</> : <><LockKeyhole size={16} />Unlock banking data</>}</button><small>This is a local demo privacy control, not bank authentication.</small></div> : loading ? <div className="banking-loading" role="status"><span className="banking-spinner" />Loading banking overview…</div> : <>
        {accounts.length === 0 || accounts.every(account => account.connection_status === "disconnected") ? <div className="banking-connect-panel">
          <div className="banking-lock"><Landmark size={25} /></div><span className="eyebrow">SANDBOX CONNECTION</span><h2>Connect a demo bank</h2>
          {accounts.length > 0 && <div className="banking-disconnected-notice" role="status">Your previous sandbox account is disconnected. Its transactions remain stored until you delete banking data.</div>}
          <p>Choose a fictional provider. Trustline will not ask for a bank password, PIN, OTP, CVV, or card number.</p>
          <div className="banking-bank-options">{["Trustline Mock Bank", "Demo Savings Bank", "Demo Commercial Bank"].map(name => <button key={name} className={bank === name ? "selected" : ""} onClick={() => setBank(name)}><Landmark size={17} />{name}</button>)}</div>
          {bank && <div className="banking-consent"><strong>Before connecting</strong><p>Trustline will use fictional account and transaction data to calculate spending, track monthly category budgets, and show financial insights. No real bank credentials are collected.</p><label><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} /> I consent to this sandbox data being stored in my local Trustline database.</label></div>}
          <button className="primary banking-connect" disabled={!bank || !consent || busy === "connect"} onClick={() => void connect()}>{busy === "connect" ? <><span className="banking-spinner light" />Connecting…</> : "Connect demo account"}</button>
          <small>Fictional sandbox data · Read only · No transfers or payments</small>
        </div> : <>
          <div className="banking-security-row"><div><ShieldCheck size={18} /><span><strong>Banking data unlocked</strong><small>DEMO SECURITY · Workspace session checked · Auto-locks in 5 minutes</small></span></div><button className="secondary" onClick={() => void lockData()}><LockKeyhole size={15} />Lock banking data</button></div>
          <div className="banking-account-grid">
            {accounts.map(account => <article className="banking-account" key={account.id}>
              <div className="banking-account-top"><span className="banking-account-icon"><Landmark size={20} /></span><span className={`banking-linked ${account.connection_status}`}><i />{account.connection_status}</span></div>
              <span className="eyebrow">{account.account_name}</span><h2>{account.institution_name}</h2><p className="banking-mask">•••• {account.mask}</p>
              {account.connection_status === "connected" && <><div className="banking-balance-label"><Wallet size={16} />Current bank balance</div><strong className="banking-balance">{money(account.current_balance)}</strong><small>Linked account balance. Goal savings are shown separately below.</small></>}
              <small>Last synced: {lastSynced(account.last_synced_at)}</small>
              <div className="banking-account-actions">{account.connection_status === "connected" ? <button className="secondary banking-sync" disabled={busy === `sync:${account.id}`} onClick={() => void sync(account)}>{busy === `sync:${account.id}` ? <span className="banking-spinner" /> : <RefreshCw size={15} />}{busy === `sync:${account.id}` ? "Syncing…" : "Sync transactions"}</button> : null}<button className="text-button banking-disconnect" disabled={busy === `disconnect:${account.id}`} onClick={() => void disconnect(account)}>{account.connection_status === "connected" ? "Disconnect bank" : "Disconnected"}</button></div>
            </article>)}
          </div>
          {accounts.some(account => account.connection_status === "connected") && <>
            <div className="banking-summary-cards"><article><Banknote size={17} /><span>Income this month</span><strong className="income">{money(summary?.income ?? 0)}</strong></article><article><ArrowUpRight size={17} /><span>Expenses this month</span><strong>{money(summary?.expenses ?? 0)}</strong></article><article><Wallet size={17} /><span>Disposable from synced activity</span><strong>{money(summary?.disposable ?? 0)}</strong></article><article><Landmark size={17} /><span>Linked bank balance</span><strong>{money(summary?.linked_balance ?? 0)}</strong></article><article><Wallet size={17} /><span>Goal savings in your plan</span><strong>{money(summary?.goal_savings ?? 0)}</strong></article></div>
            <p className="banking-plan-compare">Your existing Trustline profile plans {money(summary?.planned_monthly_expenses ?? 0)} in monthly outflows. Sandbox totals show activity seen so far and do not change goal allocations.</p>
            <section className="banking-transactions"><div className="banking-transactions-head"><div><span className="eyebrow">RECENT ACTIVITY</span><h2>Transactions</h2></div><span>{transactions.length} synced transactions</span></div>
              {transactions.length === 0 ? <div className="banking-no-transactions">No transactions yet. Sync your sandbox account to load fictional activity.</div> : <div className="banking-table-wrap"><table className="banking-table"><thead><tr><th>Merchant</th><th>Category</th><th>Date</th><th>Status</th><th className="amount-col">Amount</th></tr></thead><tbody>{transactions.map(tx => <tr key={tx.id}><td><span className="banking-merchant-icon">{tx.amount > 0 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</span><strong>{tx.merchant_name}</strong></td><td><select aria-label={`Category for ${tx.merchant_name}`} value={tx.category} disabled={busy === `category:${tx.id}`} onChange={event => void categorize(tx, event.target.value)}>{categories.map(category => <option key={category}>{category}</option>)}</select></td><td>{new Date(`${tx.date}T00:00:00`).toLocaleDateString()}</td><td>{tx.pending_status ? <span className="banking-pending">Pending</span> : <span className="banking-posted">Posted</span>}</td><td className={`amount-col ${tx.amount > 0 ? "income" : "expense"}`}>{tx.amount > 0 ? "+" : "−"}{money(tx.amount)}</td></tr>)}</tbody></table></div>}
            </section>
            <section className="banking-budget-section"><div className="banking-transactions-head"><div><span className="eyebrow">MONTHLY SPENDING</span><h2>Spending and category budgets</h2></div><span>Synced transactions · {summary?.period}</span></div>
              <p className="banking-budget-intro">Set a monthly limit for a category to compare it with synchronized spending. These demo budgets supplement your existing Trustline plan and do not change goal allocations.</p>
              {(summary?.uncapped_spending ?? []).map(item => {
                const existing = budgets.find(budget => budget.category === item.category);
                const row = summary?.budgets.find(budget => budget.category === item.category);
                return <div className="banking-budget-row" key={item.category}><div><strong>{item.category}</strong><small>Spent {money(item.spent)}{row ? row.remaining >= 0 ? ` · ${money(row.remaining)} remaining` : ` · ${money(Math.abs(row.remaining))} over budget` : " · No limit set"}</small></div><label>Monthly limit <input type="number" min="0" step="100" value={budgetDrafts[item.category] ?? existing?.budget_amount ?? ""} placeholder="Set amount" onChange={event => setBudgetDrafts(current => ({ ...current, [item.category]: event.target.value }))} /></label><button className="secondary" disabled={busy === `budget:${item.category}`} onClick={() => void saveBudget(item.category)}>{busy === `budget:${item.category}` ? "Saving…" : "Save"}</button></div>;
              })}
              {budgets.filter(budget => !(summary?.uncapped_spending ?? []).some(item => item.category === budget.category)).map(budget => <div className="banking-budget-row" key={budget.category}><div><strong>{budget.category}</strong><small>No synced spending this month · {money(budget.budget_amount)} budget</small></div><label>Monthly limit <input type="number" min="0" step="100" value={budgetDrafts[budget.category] ?? budget.budget_amount} onChange={event => setBudgetDrafts(current => ({ ...current, [budget.category]: event.target.value }))} /></label><button className="secondary" onClick={() => void saveBudget(budget.category)}>Save</button></div>)}
            </section>
            <section className="banking-insights"><span className="eyebrow">FINANCIAL INSIGHTS</span><h2>What this activity shows</h2>{(summary?.insights.length ? summary.insights : ["Sync transactions to see simple monthly spending insights."]).map(text => <p key={text}>{text}</p>)}</section>
            <section className="banking-goals"><span className="eyebrow">YOUR TRUSTLINE GOALS</span><h2>Goal savings progress</h2><p>Goal savings are amounts you allocated in your Trustline plan. They are separate from the linked bank balance; this demo never moves money.</p><div className="banking-goal-grid">{plan.goals.map(goal => { const percent = goal.target > 0 ? Math.min(100, goal.saved / goal.target * 100) : 0; return <article key={goal.id}><strong>{goal.name}</strong><span>{money(goal.saved)} / {money(goal.target)}</span><div className="banking-goal-track"><i style={{ width: `${percent}%` }} /></div><small>{Math.round(percent)}% of plan target</small></article>; })}</div></section>
          </>}
        </>}
        <details className="banking-privacy"><summary><ShieldCheck size={17} /> Banking privacy &amp; security</summary><p>Your banking information is only used to help calculate your budget and financial insights. This prototype stores a masked account number, fictional transactions, consent, and an encrypted mock provider token. Demo Security is a local privacy control and is not bank authentication or a claim of bank-level security.</p><div className="banking-privacy-actions"><button className="secondary" onClick={() => void lockData()}><LockKeyhole size={15} />Lock banking data</button><button className="banking-delete" disabled={busy === "delete"} onClick={() => void deleteData()}><Trash2 size={15} />{busy === "delete" ? "Deleting…" : "Delete all banking data"}</button></div></details>
      </>}
      <div className="banking-demo-notice"><span className="eyebrow">DEMO NOTICE</span><strong>Sandbox banking integration</strong><p>This prototype uses fictional banking data. A future Open Banking connection would require a secure provider flow and professional security review. Never enter real banking credentials here.</p></div>
    </section>
  );
}
