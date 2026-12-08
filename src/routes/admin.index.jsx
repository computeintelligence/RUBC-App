import { useEffect, useMemo, useState } from "react";
import {Link} from "react-router-dom";
import { BarChart3, RefreshCw } from "lucide-react";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import StatTile from "@/components/admin/StatTile";
import GivingChart from "@/components/admin/GivingChart";
import { supabaseData } from "@/api/supabaseClient";
import { fmtDate, R } from "@/lib/format";

export default AdminDashboard;

function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = async () => {
    setError(null);
    try {
      const [users, txns, events, media] = await Promise.all([
      supabaseData.entities.Member.list({ limit: 300 }),
      supabaseData.entities.Transaction.list({ sort: "-occurred_at", limit: 500 }),
      supabaseData.entities.Event.list({ sort: "starts_at", limit: 200 }),
      supabaseData.entities.MediaItem.list({ limit: 200 })]
      );
      setData({
        members: users.items || [],
        txns: txns.items || [],
        events: events.items || [],
        media: media.items || []
      });
    } catch (err) {
      setError(err?.message || "Could not load the dashboard.");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const income = useMemo(
    () =>
    (data?.txns || []).
    filter((t) => t.type === "income").
    reduce((sum, t) => sum + (t.amount_cents || 0), 0),
    [data]
  );

  const chart = useMemo(() => {
    const now = new Date();
    const buckets = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleDateString("en-ZA", { month: "short" });
      const value = (data?.txns || []).
      filter((t) => {
        if (t.type !== "income" || !t.occurred_at) return false;
        const when = new Date(t.occurred_at);
        return when.getFullYear() === d.getFullYear() && when.getMonth() === d.getMonth();
      }).
      reduce((sum, t) => sum + (t.amount_cents || 0), 0);
      buckets.push({ label, value });
    }
    return buckets;
  }, [data]);

  if (error) {
    return (
      <EmptyState
        icon={BarChart3}
        title="The dashboard didn’t load"
        hint={error}
        action={
        <button type="button" className="pill-btn mt-2" onClick={load}>
            Try again
          </button>
        } />);


  }

  if (!data) {
    return (
      <div>
        <PageTitle eyebrow="Church office" title="Dashboard" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) =>
          <div key={i} className="glass h-[92px] animate-pulse" />
          )}
        </div>
      </div>);

  }

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="Dashboard"
        subtitle="Everything published here appears in the member app"
        actions={
        <button type="button" onClick={load} className="icon-btn" aria-label="Refresh dashboard">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        } />
      

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Members" value={data.members.length} />
        <StatTile label="Income recorded" value={R(income / 100)} tone="in" />
        <StatTile label="Calendar events" value={data.events.length} />
        <StatTile label="Videos online" value={data.media.filter((m) => m.published).length} />
      </div>

      <div className="glass mt-4 p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[12.5px] font-semibold text-[hsl(var(--foreground))]">Giving, last 6 months</h2>
          <span className="text-[10.5px] text-mu">ZAR</span>
        </div>
        <GivingChart rows={chart} />
      </div>

      <div className="mb-2 mt-6 flex items-center justify-between">
        <h2 className="sec-title !text-[19px]">Recent activity</h2>
        <Link to="/admin/finance" className="text-[11px] font-semibold text-gold no-underline">
          Open finance
        </Link>
      </div>
      <div className="space-y-2.5">
        {data.txns.slice(0, 5).map((txn) =>
        <div key={txn.id} className="glass-row">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] font-semibold text-[hsl(var(--foreground))]">{txn.description}</p>
              <p className="truncate text-[11px] text-mu">
                {txn.fund || "General"} · {fmtDate(txn.occurred_at)} · {txn.source === "app" ? "App gift" : "Manual"}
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
        {data.txns.length === 0 ?
        <EmptyState
          icon={BarChart3}
          title="No transactions yet"
          hint="Record income and expenses in Finance, or share the Give page with the church family." /> :

        null}
      </div>
    </div>);

}