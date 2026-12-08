import { useState } from "react";
import { Bell, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import { supabaseData } from "@/api/supabaseClient";
import { useList } from "@/lib/useList";
import { fmtDayTime } from "@/lib/format";

export default AdminNotifications;

function AdminNotifications() {
  const updates = useList("Notification", {}, { sort: "-created_date", realtime: true });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      await supabaseData.entities.Notification.create({
        title: title.trim(),
        body: body.trim() || null,
      });
      setTitle("");
      setBody("");
      updates.reload();
      toast("Church update sent", {
        description: "It is now in every member’s notification bell.",
      });
    } catch (err) {
      toast(err?.message || "Couldn’t send that update.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (update) => {
    try {
      await supabaseData.entities.Notification.delete(update.id);
      updates.reload();
      toast("Update removed");
    } catch {
      toast("Couldn’t remove that update.");
    }
  };

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="Notifications"
        subtitle="Send a church update to every member’s notification bell."
      />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:gap-6">
        <form onSubmit={send} className="glass p-5">
          <label className="block" htmlFor="update-title">
            <span className="mb-1.5 block text-[9.5px] font-semibold uppercase tracking-[0.16em] text-mu">
              Title
            </span>
            <input
              id="update-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Sunday service moves to 9:30"
              maxLength={120}
              className="ph-input w-full py-2.5 text-[12.5px]"
              required
            />
          </label>

          <label className="mt-4 block" htmlFor="update-body">
            <span className="mb-1.5 block text-[9.5px] font-semibold uppercase tracking-[0.16em] text-mu">
              Message
            </span>
            <textarea
              id="update-body"
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={4}
              placeholder="What would you like the church family to know?"
              className="ph-input w-full resize-y py-2.5 text-[12.5px] leading-relaxed"
            />
          </label>

          <button
            type="submit"
            disabled={busy || !title.trim()}
            className="pill-btn mt-4 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? "Sending…" : "Send update"}
          </button>
          <p className="mt-2.5 text-[10.5px] leading-relaxed text-mu">
            Members see this in their notification bell beside their profile icon.
          </p>
        </form>

        <section className="mt-6 lg:mt-0">
          <h2 className="mb-2 text-[9px] font-semibold uppercase tracking-[0.28em] text-mu">
            Sent updates
          </h2>

          {updates.loading ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-[74px] animate-pulse rounded-[16px] bg-[rgba(25,21,16,0.05)]" />
              ))}
            </div>
          ) : updates.error ? (
            <EmptyState
              icon={Bell}
              title="The updates didn’t load"
              hint={updates.error}
              action={
                <button type="button" className="pill-btn mt-2" onClick={updates.reload}>
                  Try again
                </button>
              }
            />
          ) : updates.items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No updates sent yet"
              hint="Your first church update will appear here after you send it."
            />
          ) : (
            <ul className="space-y-2">
              {updates.items.map((update) => (
                <li key={update.id} className="glass p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-serifd text-[15px] leading-snug text-ink">{update.title}</p>
                      {update.body ? (
                        <p className="mt-1 text-[11.5px] leading-relaxed text-mu">{update.body}</p>
                      ) : null}
                      <p className="mt-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-mu">
                        {fmtDayTime(update.created_date)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => remove(update)}
                      aria-label={`Remove ${update.title}`}
                      className="icon-btn h-8 w-8"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
