import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CalendarDays, Heart, PlayCircle, Search } from "lucide-react";
import { Image } from "@/components/ui/image";

// Quick actions grid used inside the card on Home.
const ACTIONS = [
  { to: "/bible", label: "Listen to Bible", icon: BookOpen },
  { to: "/watch", label: "Watch sermons", icon: PlayCircle },
  { to: "/give", label: "Give", icon: Heart },
  { to: "/events", label: "Events", icon: CalendarDays },
];

export default function QuickActions() {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {ACTIONS.map(({ to, label, icon: Icon }, i) => (
        <Link
          key={to}
          to={to}
          className="group flex flex-col gap-3 rounded-[14px] border border-[var(--line)] bg-[var(--surface-2)] p-3.5 no-underline transition-colors hover:border-[var(--brand)] hover:bg-[rgba(138,106,52,0.05)]"
        >
          <span className="flex items-start justify-between">
            <Icon className="h-[18px] w-[18px] text-[var(--brand)]" aria-hidden="true" />
            <span className="index-num">{String(i + 1).padStart(2, "0")}</span>
          </span>
          <span className="font-serifd text-[14.5px] leading-tight text-ink">{label}</span>
        </Link>
      ))}
    </div>
  );
}

export function ContinueReadingRow({ item, loading }) {
  if (loading) {
    return (
      <div
        className="h-[78px] animate-pulse rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)]"
        aria-hidden="true"
      />
    );
  }
  if (!item) {
    return (
      <p className="rounded-[12px] border border-dashed border-[var(--line)] px-4 py-4 text-[12px] leading-relaxed text-mu">
        Nothing published yet — the church office adds books in the Library.{" "}
        <Link to="/library" className="text-[var(--brand)] underline">
          Open the Library
        </Link>
      </p>
    );
  }
  return (
    <Link
      to={`/library/${item.id}`}
      className="group flex items-center gap-3.5 rounded-[12px] border border-[var(--line)] bg-[var(--surface-2)] p-3 no-underline transition-colors hover:border-[rgba(138,106,52,0.4)]"
    >
      <span className="block h-[62px] w-[44px] flex-none overflow-hidden rounded-[3px] bg-gradient-to-br from-[#e6d2a9] to-[#c2410c] shadow-[0_10px_18px_-12px_rgba(25,21,16,0.6)]">
        {item.cover_url ? (
          <Image
            src={item.cover_url}
            alt={`Cover of ${item.title}`}
            className="h-full w-full object-cover"
            fittingType="fill"
          />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-serifd text-[15px] leading-tight text-ink">
          {item.title}
        </span>
        <span className="mt-1 block text-[8.5px] font-semibold uppercase tracking-[0.2em] text-mu">
          Continue reading
        </span>
      </span>
      <ArrowRight className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
    </Link>
  );
}

export function SearchField({ value, onChange, onSubmit }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className="mb-4 flex items-center gap-2.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_2px_rgba(25,21,16,0.03)] transition-colors focus-within:border-[var(--brand)]"
      role="search"
    >
      <Search className="h-4 w-4 flex-none text-mu" aria-hidden="true" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search verses, sermons, notes"
        aria-label="Search verses, sermons and notes"
        className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-mu"
      />
    </form>
  );
}