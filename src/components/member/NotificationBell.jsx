import { useEffect, useMemo, useState } from "react";
import { Bell, CalendarClock, Megaphone } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useList } from "@/lib/useList";
import { fmtDayTime, nextOccurrence } from "@/lib/format";

const SEEN_KEY = "rubc-notifications-seen";

function reminderLead(minutes) {
  if (minutes >= 1440) return "1 day before";
  if (minutes >= 120) return `${Math.round(minutes / 60)} hours before`;
  if (minutes >= 60) return "1 hour before";
  return `${minutes} min before`;
}

// The member's notification bell: church updates from the office plus the
// reminders they set on the events calendar, newest first.
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState("");

  useEffect(() => {
    try {
      setSeenAt(localStorage.getItem(SEEN_KEY) || "");
    } catch {
      setSeenAt("");
    }
  }, []);

  const updates = useList("Notification", {}, { sort: "-created_date", realtime: true, limit: 50 });
  const reminders = useList("EventReminder", {}, { realtime: true, limit: 50 });
  const events = useList("Event", {}, { limit: 200 });

  const items = useMemo(() => {
    const now = new Date();
    const eventById = new Map(events.items.map((event) => [event.id, event]));

    const reminderItems = reminders.items
      .map((reminder) => {
        const event = eventById.get(reminder.event_id);
        const when = nextOccurrence(event || { starts_at: reminder.starts_at }, now);
        if (!when || when < new Date(now.getTime() - 3600000)) return null;
        const lead = reminder.remind_before_min || 60;
        const at = new Date(when.getTime() - lead * 60000);
        return {
          id: `reminder-${reminder.id}`,
          kind: "reminder",
          title: event?.title || reminder.event_title || "Event reminder",
          body: `Starts ${fmtDayTime(when)} · ${reminderLead(lead)}`,
          at,
          due: at <= now,
        };
      })
      .filter(Boolean);

    const updateItems = updates.items.map((update) => ({
      id: update.id,
      kind: "update",
      title: update.title,
      body: update.body || "",
      at: new Date(update.created_date),
      due: false,
    }));

    return [...reminderItems, ...updateItems].sort((a, b) => b.at - a.at);
  }, [reminders.items, events.items, updates.items]);

  const isUnread = (item) =>
    item.kind === "reminder" ? item.due : !seenAt || item.at > new Date(seenAt);

  const unread = items.filter(isUnread).length;

  const markSeen = () => {
    const now = new Date().toISOString();
    try {
      localStorage.setItem(SEEN_KEY, now);
    } catch {
      // private mode — the badge simply comes back next visit
    }
    setSeenAt(now);
  };

  const changeOpen = (next) => {
    setOpen(next);
    if (next) {
      // Pick up reminders and updates saved since this header first mounted.
      reminders.reload();
      events.reload();
      updates.reload();
    } else {
      markSeen();
    }
  };

  const openPanel = () => changeOpen(true);

  return (
    <>
      <button
        type="button"
        onClick={openPanel}
        className="icon-btn relative"
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unread ? (
          <span
            className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--brand)] ring-2 ring-[var(--surface)]"
            aria-hidden="true"
          />
        ) : null}
      </button>

      <Sheet open={open} onOpenChange={changeOpen}>
        <SheetContent
          side="right"
          className="flex w-full max-w-[400px] flex-col border-l border-[var(--line)] bg-[var(--surface)] p-0"
        >
          <SheetHeader className="border-b border-[var(--line)] px-5 pb-4 pt-5 text-left">
            <SheetTitle className="font-serifd text-[21px] leading-tight text-ink">
              Notifications
            </SheetTitle>
            <p className="text-[11px] text-mu">Church updates and your event reminders.</p>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {items.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-12 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--line)] text-mu">
                  <Bell className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="font-serifd text-[17px] text-ink">You’re all caught up</p>
                <p className="max-w-[26ch] text-[11.5px] leading-relaxed text-mu">
                  Church updates and event reminders will appear here.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {items.map((item) => {
                  const unreadItem = isUnread(item);
                  return (
                    <li
                      key={item.id}
                      className={`rounded-[14px] border p-3.5 ${
                        unreadItem
                          ? "border-[rgba(194,65,12,0.32)] bg-[rgba(194,65,12,0.05)]"
                          : "border-[var(--line)]"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-[9px] border border-[var(--line)] text-[var(--brand)]">
                          {item.kind === "reminder" ? (
                            <CalendarClock className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Megaphone className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-semibold leading-snug text-ink">
                            {item.title}
                          </p>
                          {item.body ? (
                            <p className="mt-1 text-[11.5px] leading-relaxed text-mu">{item.body}</p>
                          ) : null}
                          <p className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-mu">
                            {fmtDayTime(item.at)}
                          </p>
                        </div>
                        {unreadItem ? (
                          <span
                            className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full bg-[var(--brand)]"
                            aria-label="Unread"
                          />
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
