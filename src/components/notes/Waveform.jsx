import { cn } from "@/lib/utils";

// Fixed, deterministic bar heights so the waveform never shifts between renders.
const BARS = Array.from({ length: 56 }, (_, i) => {
  const v = Math.abs(Math.sin(i * 0.9) * 0.62 + Math.sin(i * 2.3) * 0.38);
  return Math.round(18 + v * 82);
});

export default function Waveform({ progress = 0, active = false, className }) {
  const pct = Math.max(0, Math.min(1, progress || 0));

  return (
    <div
      aria-hidden="true"
      className={cn("flex h-[54px] w-full items-center gap-[2px] overflow-hidden", className)}
    >
      {BARS.map((h, i) => (
        <span
          key={i}
          className={cn(
            "min-w-0 flex-1 rounded-full",
            i / BARS.length < pct ? "bg-[#a5603c]" : "bg-[rgba(25,21,16,0.17)]",
            active ? "wave-bar" : "transition-colors duration-300",
          )}
          style={{ height: `${h}%`, animationDelay: `${(i % 9) * 0.09}s` }}
        />
      ))}
    </div>
  );
}