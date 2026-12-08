import { useEffect, useMemo, useState } from "react";
import { CalendarRange, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import Drawer from "@/components/admin/Drawer";
import { supabaseData } from "@/api/supabaseClient";
import { fmtDate, fmtTime } from "@/lib/format";

export default AdminEvents;

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/** The next time a weekly gathering falls on `weekday` (0 = Sunday) at `time`. */
function nextWeekdayAt(weekday, time) {
  const [hours, minutes] = String(time || "09:00").split(":").map(Number);
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
  next.setDate(next.getDate() + ((weekday - next.getDay() + 7) % 7));
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 7);
  return next;
}

const toDateInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const toTimeInput = (iso) => {
  if (!iso) return "09:00";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "09:00";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function occursOn(event, date) {
  const start = new Date(event.starts_at);
  if (Number.isNaN(start.getTime())) return false;
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const first = new Date(start);
  first.setHours(0, 0, 0, 0);
  if (event.recurrence === "weekly") return day >= first && day.getDay() === first.getDay();
  return day.getTime() === first.getTime();
}

function AdminEvents() {
  const [events, setEvents] = useState([]);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    date: toDateInput(new Date().toISOString()),
    weekday: new Date().getDay(),
    time: "09:00",
    recurrence: "none",
    image_url: ""
  });
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const result = await supabaseData.entities.Event.list({ sort: "starts_at", limit: 300 });
      setEvents(result.items || []);
      setState("ready");
    } catch (err) {
      setError(err?.message || "Could not load the calendar.");
      setState("error");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstWeekday; i += 1) list.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) list.push(new Date(year, month, d));
    return list;
  }, [cursor]);

  const openCreate = (date) => {
    const start = date || new Date();
    setEditingId(null);
    setForm({
      title: "",
      description: "",
      location: "",
      date: toDateInput(start.toISOString()),
      weekday: start.getDay(),
      time: "09:00",
      recurrence: "none",
      image_url: ""
    });
    setOpen(true);
  };

  const openEdit = (event) => {
    const start = new Date(event.starts_at);
    setEditingId(event.id);
    setForm({
      title: event.title || "",
      description: event.description || "",
      location: event.location || "",
      date: toDateInput(event.starts_at),
      weekday: Number.isNaN(start.getTime()) ? new Date().getDay() : start.getDay(),
      time: toTimeInput(event.starts_at),
      recurrence: event.recurrence || "none",
      image_url: event.image_url || ""
    });
    setOpen(true);
  };

  const uploadImage = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await supabaseData.integrations.Core.UploadFile({ file });
      setForm((current) => ({ ...current, image_url: file_url }));
      toast("Feature image uploaded");
    } catch {
      toast("The image couldn’t be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const weekly = form.recurrence === "weekly";
    if (!form.title.trim()) {
      toast("Add a title.");
      return;
    }
    if (!weekly && !form.date) {
      toast("Choose the date of the event.");
      return;
    }
    setBusy(true);
    // A weekly gathering repeats on its weekday, so only the day and time are set.
    const startsAt = weekly
      ? nextWeekdayAt(Number(form.weekday), form.time)
      : new Date(`${form.date}T${form.time || "09:00"}:00`);
    const endsAt = new Date(startsAt.getTime() + 90 * 60000);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      location: form.location.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      recurrence: form.recurrence,
      image_url: form.image_url.trim() || null
    };
    try {
      if (editingId) {
        await supabaseData.entities.Event.update(editingId, payload);
        toast("Event updated", { description: "The member calendar is already in sync." });
      } else {
        await supabaseData.entities.Event.create(payload);
        toast("Event added", { description: "Synced to the member app." });
      }
      setOpen(false);
      load();
    } catch {
      toast("The event couldn’t be saved.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (event) => {
    if (!window.confirm(`Delete “${event.title}”?`)) return;
    try {
      await supabaseData.entities.Event.delete(event.id);
      toast("Event deleted");
      load();
    } catch {
      toast("Couldn’t delete that event.");
    }
  };

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="Events calendar"
        subtitle="Changes sync to the member app"
        actions={
        <button
          type="button"
          onClick={() => openCreate(null)}
          className="pill-btn !border-gold !text-gold">
          
            <Plus className="h-4 w-4" aria-hidden="true" /> New event
          </button>
        } />
      

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:gap-6">
        <div className="glass p-4">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              className="icon-btn h-9 w-9"
              aria-label="Previous month">
              
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="font-serifd text-[19px] font-bold text-[hsl(var(--foreground))]">
              {cursor.toLocaleDateString("en-ZA", { month: "long", year: "numeric" })}
            </p>
            <button
              type="button"
              onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
              className="icon-btn h-9 w-9"
              aria-label="Next month">
              
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1">
            {WEEKDAYS.map((d, i) =>
            <span
              key={`${d}-${i}`}
              className="text-center text-[9.5px] font-semibold uppercase tracking-[0.1em] text-mu">
              
                {d}
              </span>
            )}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((date, index) => {
              if (!date) return <span key={`empty-${index}`} />;
              const dayEvents = events.filter((event) => occursOn(event, date));
              const isToday = toDateInput(date.toISOString()) === toDateInput(new Date().toISOString());
              return (
                <button
                  key={date.toISOString()}
                  type="button"
                  onClick={() => openCreate(date)}
                  className={`relative flex h-[52px] flex-col items-center justify-center rounded-[12px] border text-[11.5px] transition-colors text-[hsl(var(--foreground))] ${
                  isToday ?
                  "border-gold bg-[rgba(224,173,85,0.14)] text-gold" :
                  "border-transparent hover:border-[var(--ln)]"}`
                  }
                  aria-label={`${date.getDate()} — add an event`}>
                  
                  {date.getDate()}
                  {dayEvents.length > 0 ?
                  <span className="mt-0.5 flex gap-0.5">
                      {dayEvents.slice(0, 3).map((event) =>
                    <span key={event.id} className="h-1 w-1 rounded-full bg-gold" />
                    )}
                    </span> :
                  null}
                </button>);

            })}
          </div>
        </div>

        <div className="mt-4 lg:mt-0">
          <h2 className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-mu">
            All events
          </h2>
          {state === "loading" ?
          <div className="space-y-2.5">
              {[0, 1, 2].map((i) =>
            <div key={i} className="h-[64px] animate-pulse rounded-[22px] bg-[rgba(25,21,16,0.05)]" />
            )}
            </div> :
          state === "error" ?
          <EmptyState
            icon={CalendarRange}
            title="The calendar didn’t load"
            hint={error}
            action={
            <button type="button" className="pill-btn mt-2" onClick={load}>
                  Try again
                </button>
            } /> :

          events.length === 0 ?
          <EmptyState
            icon={CalendarRange}
            title="No events yet"
            hint="Create the first gathering — it appears in the member app straight away." /> :


          <div className="space-y-2.5">
              {events.map((event) =>
            <div key={event.id} className="glass-row">
                  {event.image_url ?
              <img
                src={event.image_url}
                alt=""
                className="h-11 w-11 flex-none rounded-[12px] border border-[var(--line)] bg-[rgba(25,21,16,0.06)] object-contain" /> :
              null}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-[hsl(var(--foreground))]">{event.title}</p>
                    <p className="truncate text-[11px] text-mu">
                      {event.recurrence === "weekly" ?
                  `Every ${WEEKDAY_NAMES[new Date(event.starts_at).getDay()]}` :
                  fmtDate(event.starts_at)}{" · "}
                      {fmtTime(event.starts_at)}
                    </p>
                  </div>
                  <button
                type="button"
                onClick={() => openEdit(event)}
                className="icon-btn h-9 w-9"
                aria-label={`Edit ${event.title}`}>
                
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                type="button"
                onClick={() => remove(event)}
                className="icon-btn h-9 w-9"
                aria-label={`Delete ${event.title}`}>
                
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
            )}
            </div>
          }
        </div>
      </div>

      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? "Edit event" : "New event"}>
        
        <form onSubmit={save} className="space-y-3">
          <div>
            <label htmlFor="event-title" className="mb-1.5 block text-[11px] text-mu">
              Title
            </label>
            <input
              id="event-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="ph-input"
              required />
            
          </div>
          <div>
            <label htmlFor="event-recurrence" className="mb-1.5 block text-[11px] text-mu">
              Repeats
            </label>
            <select
              id="event-recurrence"
              value={form.recurrence}
              onChange={(e) => setForm({ ...form, recurrence: e.target.value })}
              className="ph-input">
              
              <option value="none">One-off event</option>
              <option value="weekly">Every week</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {form.recurrence === "weekly" ?
            <div>
                <label htmlFor="event-weekday" className="mb-1.5 block text-[11px] text-mu">
                  Day of the week
                </label>
                <select
                id="event-weekday"
                value={form.weekday}
                onChange={(e) => setForm({ ...form, weekday: Number(e.target.value) })}
                className="ph-input">
                
                  {WEEKDAY_NAMES.map((name, index) =>
                <option key={name} value={index}>
                      {name}
                    </option>
                )}
                </select>
              </div> :

            <div>
                <label htmlFor="event-date" className="mb-1.5 block text-[11px] text-mu">
                  Date
                </label>
                <input
                id="event-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="ph-input"
                required />
              
              </div>
            }
            <div>
              <label htmlFor="event-time" className="mb-1.5 block text-[11px] text-mu">
                Time
              </label>
              <input
                id="event-time"
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                className="ph-input" />
              
            </div>
          </div>
          <div>
            <label htmlFor="event-location" className="mb-1.5 block text-[11px] text-mu">
              Location
            </label>
            <input
              id="event-location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              placeholder="Main Sanctuary"
              className="ph-input" />
            
          </div>
          <div>
            <label htmlFor="event-description" className="mb-1.5 block text-[11px] text-mu">
              Description
            </label>
            <textarea
              id="event-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="ph-input resize-y" />
            
          </div>
          <div>
            <span className="mb-1.5 block text-[11px] text-mu">Feature image (optional)</span>
            {form.image_url ?
            <div className="relative mb-2 overflow-hidden rounded-[14px] border border-[var(--line)]">
                <img
                src={form.image_url}
                alt="Event feature preview"
                className="max-h-[360px] w-full object-contain" />
              
                <button
                type="button"
                onClick={() => setForm({ ...form, image_url: "" })}
                className="absolute right-2 top-2 rounded-full bg-[rgba(17,17,17,0.72)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white">
                
                  Remove
                </button>
              </div> :
            null}
            <label className="pill-btn w-full cursor-pointer">
              <Upload className="h-4 w-4" aria-hidden="true" />
              {uploading ? "Uploading…" : form.image_url ? "Replace image" : "Upload a feature image"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  uploadImage(e.target.files?.[0]);
                  e.target.value = "";
                }} />
              
            </label>
          </div>
          <button type="submit" disabled={busy || uploading} className="btn-primary">
            {busy ? "Saving…" : editingId ? "Save event" : "Add to calendar"}
          </button>
          <p className="text-[10.5px] leading-relaxed text-mu">
            Members see this event immediately and can set a reminder 1 hour or 1 day before.
          </p>
        </form>
      </Drawer>
    </div>);

}