import { useEffect, useMemo, useState } from "react";
import { Download, Plus, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import Drawer from "@/components/admin/Drawer";
import { supabaseData } from "@/api/supabaseClient";
import { billingRoles, ROLE_OPTIONS } from "@/lib/roles";
import { csvDownload, fmtDate, initials } from "@/lib/format";
import { inviteMember, updateMember } from "@/lib/appData";

export default AdminMembers;

const PAGE_SIZE = 8;

function AdminMembers() {
  const [members, setMembers] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [invite, setInvite] = useState({ email: "", memberRole: "member" });
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const result = await supabaseData.entities.Member.list({ sort: "full_name", limit: 200 });
      setMembers(result.items || []);
      setState("ready");
    } catch (err) {
      setError(err?.message || "Could not load members.");
      setState("error");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) =>
    `${m.full_name || ""} ${m.email || ""} ${m.member_role || ""}`.toLowerCase().includes(q)
    );
  }, [members, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const setRole = async (member, memberRole) => {
    try {
      await updateMember({ memberId: member.id, memberRole });
      toast("Role updated", { description: `${member.full_name || member.email} · ${memberRole}` });
      load();
    } catch (err) {
      toast(err?.message || "Couldn’t update that role.");
    }
  };

  const toggleStatus = async (member) => {
    const next = member.status === "inactive" ? "active" : "inactive";
    try {
      await updateMember({ memberId: member.id, status: next });
      toast(next === "active" ? "Member reactivated" : "Member deactivated", {
        description: member.full_name || member.email
      });
      load();
    } catch (err) {
      toast(err?.message || "Couldn’t change that status.");
    }
  };

  const submitInvite = async (e) => {
    e.preventDefault();
    if (!invite.email.trim()) {
      toast("Add an email address first.");
      return;
    }
    setBusy(true);
    try {
      await inviteMember({ email: invite.email.trim(), memberRole: invite.memberRole });
      toast("Invitation sent", {
        description: `${invite.email.trim()} can join as a ${invite.memberRole}.`
      });
      setInvite({ email: "", memberRole: "member" });
      setDrawerOpen(false);
      load();
    } catch (err) {
      toast(err?.message || "Couldn’t send that invitation.");
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    csvDownload("rise-up-members.csv", [
    ["Name", "Email", "Church role", "Status", "Joined"],
    ...members.map((m) => [
    m.full_name || "",
    m.email || "",
    m.member_role || "member",
    m.status || "active",
    fmtDate(m.joined_at || m.created_date)]
    )]
    );
    toast("Member list exported");
  };

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="Members"
        subtitle={`${members.length} registered`}
        actions={
        <>
            <button type="button" onClick={exportCsv} className="pill-btn" aria-label="Export members to CSV">
              <Download className="h-4 w-4" aria-hidden="true" /> CSV
            </button>
            <button type="button" onClick={() => setDrawerOpen(true)} className="pill-btn !border-gold !text-gold">
              <UserPlus className="h-4 w-4" aria-hidden="true" /> Invite
            </button>
          </>
        } />
      

      <div className="mb-4 flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
        <Search className="h-4 w-4 text-mu" aria-hidden="true" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
          placeholder="Search members"
          aria-label="Search members"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-cream outline-none placeholder:text-mu" />
        
      </div>

      {state === "loading" ?
      <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) =>
        <div key={i} className="h-[66px] animate-pulse rounded-[22px] bg-[rgba(25,21,16,0.05)]" />
        )}
        </div> :
      state === "error" ?
      <EmptyState
        icon={UserPlus}
        title="Members didn’t load"
        hint={error}
        action={
        <button type="button" className="pill-btn mt-2" onClick={load}>
              Try again
            </button>
        } /> :

      filtered.length === 0 ?
      <EmptyState
        icon={UserPlus}
        title="No members match"
        hint="Try another search, or invite someone new to the church app."
        action={
        <button type="button" className="pill-btn mt-2" onClick={() => setDrawerOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Invite member
            </button>
        } /> :


      <>
          <div className="hidden gap-3 px-4 pb-2 text-[10px] uppercase tracking-[0.14em] text-mu md:grid md:grid-cols-[minmax(0,1fr)_140px_110px_120px]">
            <span>Member</span>
            <span>Church role</span>
            <span>Status</span>
            <span>Joined</span>
          </div>
          <div className="space-y-2.5">
            {current.map((member) =>
          <div
            key={member.id}
            className="glass-row flex-wrap md:grid md:grid-cols-[minmax(0,1fr)_140px_110px_120px] md:items-center">
            
                <div className="flex min-w-0 items-center gap-3">
                  <span className="avatar h-10 w-10 text-[11px]">{initials(member.full_name)}</span>
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-semibold text-[hsl(var(--foreground))]">
                      {member.full_name || "New member"}
                      {member.member_role === "admin" ?
                  <span className="tag ml-2 !bg-[rgba(224,173,85,0.2)]">Admin</span> :
                  null}
                    </p>
                    <p className="truncate text-[11px] text-mu">{member.email}</p>
                  </div>
                </div>

                <label className="mt-2 block md:mt-0">
                  <span className="sr-only">{`Church role for ${member.full_name || member.email}`}</span>
                  <select
                value={member.member_role || "member"}
                onChange={(e) => setRole(member, e.target.value)}
                className="w-full rounded-[12px] border border-[var(--ln)] bg-surface2 px-2.5 py-1.5 text-[11.5px] text-cream">
                
                    {ROLE_OPTIONS.map((r) =>
                <option key={r} value={r}>
                        {billingRoles[r]}
                      </option>
                )}
                  </select>
                </label>

                <button
              type="button"
              onClick={() => toggleStatus(member)}
              className={`chip mt-2 md:mt-0 ${member.status === "inactive" ? "!text-mu" : "!text-[#5fb36a]"}`}
              aria-label={
              member.status === "inactive" ?
              `Reactivate ${member.full_name || member.email}` :
              `Deactivate ${member.full_name || member.email}`
              }>
              
                  {member.status === "inactive" ? "Inactive" : "Active"}
                </button>

                <span className="mt-2 text-[11px] text-mu md:mt-0">
                  {fmtDate(member.joined_at || member.created_date)}
                </span>
              </div>
          )}
          </div>

          {pageCount > 1 ?
        <div className="mt-4 flex items-center justify-between">
              <button
            type="button"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={page === 0}
            className="pill-btn disabled:opacity-40">
            
                Previous
              </button>
              <span className="text-[11px] text-mu">
                Page {page + 1} of {pageCount}
              </span>
              <button
            type="button"
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={page >= pageCount - 1}
            className="pill-btn disabled:opacity-40">
            
                Next
              </button>
            </div> :
        null}
        </>
      }

      <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Invite a member">
        <form onSubmit={submitInvite} className="space-y-3">
          <div>
            <label htmlFor="invite-email" className="mb-1.5 block text-[11px] text-mu">
              Email address
            </label>
            <input
              id="invite-email"
              type="email"
              value={invite.email}
              onChange={(e) => setInvite({ ...invite, email: e.target.value })}
              placeholder="member@example.com"
              className="ph-input"
              required />
            
          </div>
          <div>
            <label htmlFor="invite-role" className="mb-1.5 block text-[11px] text-mu">
              Church role
            </label>
            <select
              id="invite-role"
              value={invite.memberRole}
              onChange={(e) => setInvite({ ...invite, memberRole: e.target.value })}
              className="ph-input">
              
              {ROLE_OPTIONS.map((r) =>
              <option key={r} value={r}>
                  {billingRoles[r]}
                </option>
              )}
            </select>
          </div>
          <p className="text-[11px] leading-relaxed text-mu">
            They’ll receive an invitation email and join the member app. Admin rights are granted
            separately in App Users.
          </p>
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? "Sending…" : "Send invitation"}
          </button>
        </form>
      </Drawer>
    </div>);

}