import { useEffect, useMemo, useState } from "react";
import { BarChart3, Download, Plus } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import StatTile from "@/components/admin/StatTile";
import Drawer from "@/components/admin/Drawer";
import { supabaseData } from "@/api/supabaseClient";
import { csvDownload, fmtDate, R } from "@/lib/format";
import { useList } from "@/lib/useList";

export default AdminFinance;

const today = () => new Date().toISOString().slice(0, 10);

function AdminFinance() {
  const txns = useList("Transaction", {}, { sort: "-occurred_at", limit: 300 });
  const funds = useList("Fund", {}, { sort: "sort" });
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState({ type: "all", fund: "all", source: "all", from: "", to: "" });
  const [form, setForm] = useState({
    type: "income",
    amount: "",
    fund: "Tithe",
    description: "",
    date: today()
  });

  const fundNames = funds.items.length ?
  funds.items.map((f) => f.name) :
  ["Tithe", "Offering", "Building Fund", "Missions", "Operations"];

  const income = txns.items.
  filter((t) => t.type === "income").
  reduce((sum, t) => sum + (t.amount_cents || 0), 0);
  const expenses = txns.items.
  filter((t) => t.type === "expense").
  reduce((sum, t) => sum + (t.amount_cents || 0), 0);

  const filtered = useMemo(
    () =>
    txns.items.filter((t) => {
      if (filters.type !== "all" && t.type !== filters.type) return false;
      if (filters.fund !== "all" && (t.fund || "") !== filters.fund) return false;
      if (filters.source !== "all" && (t.source || "manual") !== filters.source) return false;
      const when = t.occurred_at ? t.occurred_at.slice(0, 10) : "";
      if (filters.from && when < filters.from) return false;
      if (filters.to && when > filters.to) return false;
      return true;
    }),
    [txns.items, filters]
  );

  const save = async (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) {
      toast("Add an amount first.");
      return;
    }
    if (!form.description.trim()) {
      toast("Add a description first.");
      return;
    }
    setBusy(true);
    try {
      await supabaseData.entities.Transaction.create({
        type: form.type,
        amount_cents: Math.round(amount * 100),
        currency: "ZAR",
        fund: form.fund,
        description: form.description.trim(),
        method: "Manual",
        status: "completed",
        source: "manual",
        occurred_at: new Date(`${form.date}T09:00:00`).toISOString()
      });
      toast("Transaction recorded");
      setForm({ type: "income", amount: "", fund: fundNames[0], description: "", date: today() });
      setOpen(false);
      txns.reload();
    } catch {
      toast("The transaction couldn’t be recorded.");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    csvDownload("rise-up-finance.csv", [
    ["Date", "Type", "Amount (ZAR)", "Fund", "Description", "Method", "Source", "Donor"],
    ...filtered.map((t) => [
    fmtDate(t.occurred_at),
    t.type,
    ((t.amount_cents || 0) / 100).toFixed(2),
    t.fund || "",
    t.description || "",
    t.method || "",
    t.source || "manual",
    t.donor_name || ""]
    )]
    );
    toast("Ledger exported");
  };

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="Finance"
        subtitle="Transactions and donations"
        actions={
        <>
            <button type="button" onClick={exportCsv} className="pill-btn" aria-label="Export the ledger to CSV">
              <Download className="h-4 w-4" aria-hidden="true" /> CSV
            </button>
            <button
            type="button"
            onClick={() => setOpen(true)}
            className="pill-btn !border-gold !text-gold">
            
              <Plus className="h-4 w-4" aria-hidden="true" /> Record
            </button>
          </>
        } />
      

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Income" value={R(income / 100)} tone="in" />
        <StatTile label="Expenses" value={R(expenses / 100)} tone="out" />
        <StatTile label="Net" value={R((income - expenses) / 100)} />
        <StatTile label="Entries" value={txns.items.length} />
      </div>

      <div className="glass mt-4 p-4">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-mu">Type</span>
            <select
              value={filters.type}
              onChange={(e) => setFilters({ ...filters, type: e.target.value })}
              className="ph-input !py-2 !text-[12px]">
              
              <option value="all">All</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-mu">Fund</span>
            <select
              value={filters.fund}
              onChange={(e) => setFilters({ ...filters, fund: e.target.value })}
              className="ph-input !py-2 !text-[12px]">
              
              <option value="all">All funds</option>
              {fundNames.map((name) =>
              <option key={name} value={name}>
                  {name}
                </option>
              )}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-mu">Source</span>
            <select
              value={filters.source}
              onChange={(e) => setFilters({ ...filters, source: e.target.value })}
              className="ph-input !py-2 !text-[12px]">
              
              <option value="all">All</option>
              <option value="app">App donations</option>
              <option value="manual">Manual</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-mu">From</span>
              <input
                type="date"
                value={filters.from}
                onChange={(e) => setFilters({ ...filters, from: e.target.value })}
                className="ph-input !px-2 !py-2 !text-[11px]" />
              
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-[0.14em] text-mu">To</span>
              <input
                type="date"
                value={filters.to}
                onChange={(e) => setFilters({ ...filters, to: e.target.value })}
                className="ph-input !px-2 !py-2 !text-[11px]" />
              
            </label>
          </div>
        </div>
      </div>

      <div className="mb-2 mt-5 flex items-center justify-between">
        <h2 className="sec-title !text-[19px]">Ledger</h2>
        <span className="text-[10.5px] text-mu">{filtered.length} entries</span>
      </div>

      {txns.loading ?
      <div className="space-y-2.5">
          {[0, 1, 2].map((i) =>
        <div key={i} className="h-[64px] animate-pulse rounded-[22px] bg-[rgba(25,21,16,0.05)]" />
        )}
        </div> :
      txns.error ?
      <EmptyState
        icon={BarChart3}
        title="The ledger didn’t load"
        hint={txns.error}
        action={
        <button type="button" className="pill-btn mt-2" onClick={txns.reload}>
              Try again
            </button>
        } /> :

      filtered.length === 0 ?
      <EmptyState
        icon={BarChart3}
        title="No transactions match"
        hint="Clear the filters, or record the first transaction for this period." /> :


      <div className="space-y-2.5">
          {filtered.map((txn) =>
        <div key={txn.id} className="glass-row">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-semibold text-[hsl(var(--foreground))]">{txn.description}</p>
                <p className="truncate text-[11px] text-mu">
                  {txn.fund || "General"} · {fmtDate(txn.occurred_at)} ·{" "}
                  {txn.source === "app" ? "App gift" : "Manual"}
                  {txn.donor_name ? ` · ${txn.donor_name}` : ""}
                </p>
              </div>
              <span
            className={`text-[12.5px] font-semibold ${
            txn.type === "income" ? "text-[#5fb36a]" : "text-[#d9695a]"}`
            }>
            
                {txn.type === "income" ? "+" : "−"}
                {R((txn.amount_cents || 0) / 100)}
              </span>
            </div>
        )}
        </div>
      }

      <Drawer open={open} onClose={() => setOpen(false)} title="Record transaction">
        <form onSubmit={save} className="space-y-3">
          <div>
            <label htmlFor="txn-type" className="mb-1.5 block text-[11px] text-mu">
              Type
            </label>
            <select
              id="txn-type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="ph-input">
              
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="txn-amount" className="mb-1.5 block text-[11px] text-mu">
                Amount (R)
              </label>
              <input
                id="txn-amount"
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="ph-input"
                required />
              
            </div>
            <div>
              <label htmlFor="txn-date" className="mb-1.5 block text-[11px] text-mu">
                Date
              </label>
              <input
                id="txn-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="ph-input" />
              
            </div>
          </div>
          <div>
            <label htmlFor="txn-fund" className="mb-1.5 block text-[11px] text-mu">
              Fund
            </label>
            <input
              id="txn-fund"
              list="fund-names"
              value={form.fund}
              onChange={(e) => setForm({ ...form, fund: e.target.value })}
              className="ph-input" />
            
            <datalist id="fund-names">
              {fundNames.map((name) =>
              <option key={name} value={name} />
              )}
            </datalist>
          </div>
          <div>
            <label htmlFor="txn-description" className="mb-1.5 block text-[11px] text-mu">
              Description
            </label>
            <input
              id="txn-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Sunday offering"
              className="ph-input"
              required />
            
          </div>
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? "Recording…" : "Record transaction"}
          </button>
        </form>
      </Drawer>
    </div>);

}