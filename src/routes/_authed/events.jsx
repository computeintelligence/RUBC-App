import { useMemo, useState } from "react";
import { CalendarDays, Info } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import EventRow from "@/components/events/EventRow";
import { supabaseData } from "@/api/supabaseClient";
import { useList } from "@/lib/useList";
import { isWeekly, nextOccurrence } from "@/lib/format";

export default EventsPage;

const REMINDER_OPTIONS = [
  { value: 60, label: "1 hour before" },
  { value: 1440, label: "1 day before" },
];

function EventsPage() {
  const events = useList("Event", {}, { sort: "starts_at", realtime: true });
  const reminders = useList("EventReminder", {});
  const [tab, setTab] = useState("weekly");

  const rows = useMemo(() => {
    const now = new Date();
    return events.items
      .map((event) => ({ event, when: nextOccurrence(event, now) }))
      .filter((row) => row.when)
      .sort((a, b) => a.when - b.when);
  }, [events.items]);

  const weekly = rows.filter((row) => isWeekly(row.event));
  const upcoming = rows.filter((row) => row.when >= new Date(Date.now() - 3600000));

  const reminderFor = (eventId) => reminders.items.find((r) => r.event_id === eventId);

  const toggleReminder = async (event) => {
    const existing = reminderFor(event.id);
    try {
      if (existing) {
        await supabaseData.entities.EventReminder.delete(existing.id);
        toast("Reminder turned off", { description: event.title });
      } else {
        await supabaseData.entities.EventReminder.create({
          event_id: event.id,
          event_title: event.title,
          starts_at: event.starts_at,
          remind_before_min: 60,
        });
        toast("Reminder set", { description: `${event.title} · 1 hour before` });
      }
      reminders.reload();
    } catch {
      toast("Couldn’t save that reminder.");
    }
  };

  const changeTiming = async (reminder, minutes) => {
    try {
      await supabaseData.entities.EventReminder.update(reminder.id, { remind_before_min: minutes });
      reminders.reload();
      toast("Reminder updated", {
        description: minutes === 60 ? "1 hour before" : "1 day before",
      });
    } catch {
      toast("Couldn’t update that reminder.");
    }
  };

  const list = tab === "weekly" ? weekly : upcoming;

  return (
    <div>
      <PageTitle eyebrow="Members portal" title="Events" subtitle="Synced with the church calendar" />

      <div className="mb-4 inline-flex rounded-full border border-[var(--line)] bg-[var(--surface)] p-1">
        {[
          { id: "weekly", label: "Weekly" },
          { id: "upcoming", label: "Upcoming" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-pressed={tab === t.id}
            className={`rounded-[20px] px-5 py-2 text-[12px] font-semibold transition-colors ${
              tab === t.id ? "bg-ink text-[#faf7ef]" : "text-mu"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {events.loading ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[68px] animate-pulse rounded-[22px] bg-[rgba(25,21,16,0.05)]" />
          ))}
        </div>
      ) : events.error ? (
        <EmptyState
          icon={CalendarDays}
          title="The calendar didn’t load"
          hint={events.error}
          action={
            <button type="button" className="pill-btn mt-2" onClick={events.reload}>
              Try again
            </button>
          }
        />
      ) : list.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No events here yet"
          hint="The church office adds gatherings in the Events calendar — they appear here straight away."
        />
      ) : (
        <div className="space-y-2.5">
          {list.map(({ event, when }) => {
            const reminder = reminderFor(event.id);
            return (
              <div key={event.id}>
                <EventRow
                  event={event}
                  occurrence={when}
                  reminderOn={!!reminder}
                  onToggleReminder={toggleReminder}
                  showCalendar
                />
                {reminder ? (
                  <div className="mt-1.5 flex items-center gap-2 pl-3">
                    <label
                      htmlFor={`rem-${event.id}`}
                      className="text-[10.5px] uppercase tracking-[0.14em] text-mu"
                    >
                      Remind me
                    </label>
                    <select
                      id={`rem-${event.id}`}
                      value={reminder.remind_before_min || 60}
                      onChange={(e) => changeTiming(reminder, Number(e.target.value))}
                      className="rounded-[12px] border border-[var(--ln)] bg-surface2 px-2.5 py-1.5 text-[11px] text-cream"
                    >
                      {REMINDER_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      <p className="mt-5 flex items-start gap-2 text-[10.5px] leading-relaxed text-mu">
        <Info className="mt-0.5 h-3.5 w-3.5 flex-none" aria-hidden="true" />
        In-app reminders are saved with your account. Web push isn’t available in this build, so
        reminders appear here and on your Home screen.
      </p>
    </div>
  );
}