import { Bell, BellRing, CalendarPlus } from "lucide-react";
import { fmtDayTime, icsDownload } from "@/lib/format";

// One event row: reminder bell + add-to-calendar, used on Home and Events.
export default function EventRow({ event, occurrence, reminderOn, onToggleReminder, showCalendar = false }) {
  const when = occurrence || event.starts_at;
  return (
    <div className="glass-row">
      {event.image_url ?
      <img
        src={event.image_url}
        alt=""
        className="h-11 w-11 flex-none rounded-[16px] border border-[var(--line)] bg-[rgba(25,21,16,0.06)] object-contain" /> :

      <span className="avatar h-11 w-11 rounded-[16px] text-[11px]">
        {new Date(when).getDate()}
      </span>
      }
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12.5px] font-semibold text-[hsl(var(--foreground))]">{event.title}</p>
        <p className="truncate text-[11px] text-mu">
          {fmtDayTime(when)}
          {event.location ? ` · ${event.location}` : ""}
        </p>
      </div>
      {showCalendar ?
      <button
        type="button"
        onClick={() => icsDownload({ ...event, starts_at: when })}
        className="icon-btn h-10 w-10"
        aria-label={`Add ${event.title} to my calendar`}>
        
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
        </button> :
      null}
      <button
        type="button"
        onClick={() => onToggleReminder(event)}
        className={`icon-btn h-10 w-10 ${reminderOn ? "!border-gold !text-gold" : ""}`}
        aria-label={reminderOn ? `Turn off reminder for ${event.title}` : `Remind me about ${event.title}`}
        aria-pressed={!!reminderOn}>
        
        {reminderOn ?
        <BellRing className="h-4 w-4" aria-hidden="true" /> :

        <Bell className="h-4 w-4" aria-hidden="true" />
        }
      </button>
    </div>);

}