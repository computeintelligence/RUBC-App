import { fmtClock } from "@/lib/format";
import Waveform from "@/components/notes/Waveform";

export default function VoiceTimeline({ position = 0, duration = 0, playing = false }) {
  const total = duration || 60;
  const progress = Math.max(0, Math.min(1, position / total));
  const ticks = [0.25, 0.5, 0.75].map((f) => fmtClock(total * f));

  return (
    <div className="-mx-[18px] mt-2 border-t border-[#e0d6c4] bg-[#ece5d8] px-[18px] pb-5 pt-3.5 md:mx-0 md:rounded-b-[26px]">
      <div className="flex items-center gap-[22px] text-[11px] text-mu tabular-nums">
        <b className="rounded-[20px] bg-[#14100b] px-3 py-1.5 text-[12px] font-semibold text-white">
          {fmtClock(position)}
        </b>
        {ticks.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>

      <div className="relative mt-4">
        <Waveform progress={progress} active={playing} />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 w-[2px] rounded-full bg-[#14100b] opacity-70"
          style={{ left: `calc(${progress * 100}% - 1px)` }}
        />
      </div>
    </div>
  );
}