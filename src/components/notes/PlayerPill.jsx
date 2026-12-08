import { Pause, Play, Repeat2, RotateCcw, RotateCw } from "lucide-react";
import { fmtClock } from "@/lib/format";

export default function PlayerPill({
  position = 0,
  duration = 0,
  playing = false,
  loop = false,
  recording = false,
  onToggle,
  onSeek,
  onToggleLoop,
}) {
  return (
    <div className="flex h-[68px] items-center justify-between rounded-[34px] bg-[#0a0807] pl-5 pr-2.5 shadow-[0_14px_34px_#000a,inset_0_0_0_1px_rgba(255,255,255,0.07)]">
      <div className="flex flex-col leading-[1.15] text-white">
        <b className="text-[15px] font-semibold">{fmtClock(position)}</b>
        <span className="text-[11px] text-white/80">{fmtClock(duration)}</span>
      </div>

      <div className="flex h-[50px] items-center gap-3.5 rounded-[26px] bg-gradient-to-b from-[#cf9157] to-[#8e4c2a] px-3.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.33)]">
        <button
          type="button"
          onClick={() => onSeek(-10)}
          aria-label="Rewind 10 seconds"
          className="flex"
        >
          <RotateCcw className="h-6 w-6" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-label={recording ? "Stop recording" : playing ? "Pause" : "Play"}
          className="flex h-9 w-11 items-center justify-center rounded-[14px] border border-white/15 bg-[#1a0f0a]"
        >
          {recording ? (
            <span className="h-3.5 w-3.5 rounded-full bg-[#ff5a4a]" />
          ) : playing ? (
            <Pause className="h-[18px] w-[18px] text-white" aria-hidden="true" />
          ) : (
            <Play className="h-[18px] w-[18px] text-white" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={() => onSeek(10)}
          aria-label="Forward 10 seconds"
          className="flex"
        >
          <RotateCw className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleLoop}
        aria-pressed={loop}
        aria-label="Repeat this note"
        className={`flex h-[46px] w-[46px] items-center justify-center rounded-full border border-white/15 bg-[#15100c] ${
          loop ? "text-gold" : "text-white"
        }`}
      >
        <Repeat2 className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}