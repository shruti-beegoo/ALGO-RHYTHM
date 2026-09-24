import { useEffect, useState } from "react";
import { Banknote, LockKeyhole, Wallet } from "lucide-react";
import { money } from "../types";
import { Panel, SectionTitle } from "../ui";

type Summary = {
  income: number; expenses: number; disposable: number;
  planned_monthly_expenses: number; goal_savings: number;
  unlock_expires_at: string;
  uncapped_spending: { category: string; spent: number }[];
  budgets: { category: string; budget_amount: number; spent: number; remaining: number }[];
};

export default function BankingSummaryCard({ navigate, workspaceToken }: {
  navigate: (page: string) => void; workspaceToken?: string | null;
}) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [locked, setLocked] = useState(false);
  const [expiresAt, setExpiresAt] = useState(0);
  useEffect(() => {
    const token = workspaceToken ?? localStorage.getItem("trustline-workspace-token") ?? sessionStorage.getItem("trustline-workspace-token");
    if (!token) return;
    void fetch("/api/banking/summary", { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => {
        if (response.status === 423) { setLocked(true); return null; }
        if (!response.ok) return null;
        const result = await response.json() as Partial<Summary>;
        if (!Array.isArray(result.budgets) || !Array.isArray(result.uncapped_spending) || typeof result.unlock_expires_at !== "string") return null;
        return result as Summary;
      })
      .then(result => { if (result) { setSummary(result); setExpiresAt(Date.parse(result.unlock_expires_at)); } })
      .catch(() => undefined);
  }, [workspaceToken]);
  useEffect(() => {
    if (!expiresAt) return;
    const timeout = window.setTimeout(() => { setSummary(null); setLocked(true); }, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [expiresAt]);
  if (!summary && !locked) return null;
  return <Panel className="banking-insight-panel">
    <span className="eyebrow">SANDBOX TRANSACTION INSIGHTS</span>
    <SectionTitle title="Spending from connected activity" description="Monthly totals from synchronized transactions, separate from your Trustline goal allocations." />
    {locked ? <><p>Unlock banking data in Connect bank to view the latest transaction summary.</p><button className="secondary" onClick={() => navigate("banking")}><LockKeyhole size={15} />Open Connect bank</button></> : summary && <>
      <div className="banking-insight-metrics"><div><Banknote size={16} /><small>Income</small><strong>{money(summary.income)}</strong></div><div><Wallet size={16} /><small>Expenses</small><strong>{money(summary.expenses)}</strong></div><div><Wallet size={16} /><small>Disposable from synced activity</small><strong>{money(summary.disposable)}</strong></div></div>
      {summary.budgets.slice(0, 3).map(item => <div className="data-row" key={item.category}><span>{item.category} · {money(item.spent)} of {money(item.budget_amount)}</span><strong>{item.remaining >= 0 ? `${money(item.remaining)} remaining` : `${money(Math.abs(item.remaining))} over`}</strong></div>)}
      <p className="banking-plan-compare">Your existing plan includes {money(summary.planned_monthly_expenses)} in planned monthly outflows and {money(summary.goal_savings)} already allocated to goals. Goal allocations remain separate from bank balances.</p>
      {!summary.budgets.length && <p>Set category limits in Connect bank to compare budgets with spending.</p>}
      <button className="text-button" onClick={() => navigate("banking")}>Manage banking data and budgets</button>
    </>}
  </Panel>;
}
