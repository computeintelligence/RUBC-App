import { useNavigate } from "react-router-dom";
import { ArrowLeft, Mic, Square } from "lucide-react";
import { MAX_RECORDING_SECONDS, useVoiceRecorder } from "@/lib/useVoiceRecorder";
import Waveform from "@/components/notes/Waveform";
import { fmtClock } from "@/lib/format";

// Strictly a recorder: one button, a clock and the 10 minute limit.
export default function RecordStudio() {
  const navigate = useNavigate();
  const { recording, sec, saving, toggle } = useVoiceRecorder({
    onSaved: (created) => navigate(`/notes/${created.id}`),
  });

  const progress = Math.min(1, sec / MAX_RECORDING_SECONDS);
  const status = saving
    ? "Saving your recording…"
    : recording
      ? "Recording — tap to stop and save"
      : "Tap the button to start recording";

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/notes")}
          className="icon-btn"
          aria-label="Back to notes"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <p className="eyebrow-accent">Members portal</p>
          <h1 className="h-display truncate text-[26px] leading-tight text-ink">New voice note</h1>
        </div>
      </div>

      <section className="card-lux px-5 pb-7 pt-8 text-center">
        <p className="eyebrow">Recording</p>

        <p className="mt-3 font-heading text-[54px] leading-none tracking-[-0.04em] text-[#1a1a1a] tabular-nums">
          {fmtClock(sec)}
        </p>
        <p className="mt-2 text-[10.5px] uppercase tracking-[0.16em] text-mu">
          of {fmtClock(MAX_RECORDING_SECONDS)} maximum
        </p>

        <div className="mx-auto mt-5 h-[5px] w-full max-w-[240px] overflow-hidden rounded-full bg-[rgba(25,21,16,0.1)]">
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${
              recording ? "bg-[#c0392b]" : "bg-[var(--brand)]"
            }`}
            style={{ width: `${Math.max(recording ? 2 : 0, progress * 100)}%` }}
          />
        </div>

        <Waveform active={recording} className="mx-auto mt-6 max-w-[260px]" />

        <div className="relative mx-auto mt-8 flex h-[112px] w-[112px] items-center justify-center">
          {recording ? (
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-ping rounded-full bg-[rgba(192,57,43,0.18)]"
            />
          ) : null}
          <button
            type="button"
            onClick={toggle}
            disabled={saving}
            aria-label={recording ? "Stop and save the recording" : "Start recording"}
            className={`relative flex h-[92px] w-[92px] items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
              recording
                ? "bg-[#c0392b] text-white"
                : "bg-gradient-to-br from-[#f3d28a] to-[#a9651c] text-[#241504]"
            }`}
          >
            {recording ? (
              <Square className="h-7 w-7" aria-hidden="true" />
            ) : (
              <Mic className="h-8 w-8" aria-hidden="true" />
            )}
          </button>
        </div>

        <p className="mt-5 text-[12.5px] font-semibold text-ink">
          {recording ? `Recording · ${fmtClock(sec)}` : status}
        </p>
        <p className="mx-auto mt-1.5 max-w-[30ch] text-[11px] leading-relaxed text-mu">
          Recordings stop automatically at 10 minutes and are saved privately to your notes.
        </p>
      </section>
    </div>
  );
}