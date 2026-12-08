import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import PlayerPill from "@/components/notes/PlayerPill";
import VoiceTimeline from "@/components/notes/VoiceTimeline";
import { supabaseData } from "@/api/supabaseClient";
import { fmtClock } from "@/lib/format";

// Playback only: the recording, its timeline and the player.
export default function VoiceStudio({ note }) {
  const navigate = useNavigate();
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(Number(note?.duration_s || 0));
  const [loop, setLoop] = useState(false);
  const [audioUrl, setAudioUrl] = useState("");

  // Private recordings are played through a short-lived signed URL.
  useEffect(() => {
    if (!note?.audio_uri) return undefined;
    let alive = true;
    supabaseData.integrations.Core.CreateFileSignedUrl({ file_uri: note.audio_uri, expires_in: 3600 })
      .then((res) => {
        if (alive) setAudioUrl(res.signed_url);
      })
      .catch(() => toast("The recording couldn’t be loaded."));
    return () => {
      alive = false;
    };
  }, [note?.audio_uri]);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) {
      toast("This recording is still loading.");
      return;
    }
    if (audio.paused) {
      audio.play().catch(() => toast("This recording couldn’t play."));
    } else {
      audio.pause();
    }
  };

  const seek = (delta) => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || duration, audio.currentTime + delta));
    setPosition(audio.currentTime);
  };

  return (
    <div className="relative">
      <audio
        ref={audioRef}
        src={audioUrl || undefined}
        loop={loop}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || duration)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        preload="metadata"
      />

      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate("/notes")}
          className="icon-btn"
          aria-label="Back to notes"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink">{note?.title || "Voice note"}</p>
          <p className="truncate text-[10.5px] text-mu">
            {note?.duration_s ? `Voice note · ${fmtClock(note.duration_s)}` : "Voice note"}
          </p>
        </div>
      </div>

      <div className="ivory-sheet -mx-[18px] mt-1 px-[18px] pb-6 pt-5 md:mx-0 md:rounded-[32px]">
        <div className="ivory-handle md:hidden" />
        <p className="eyebrow-accent text-center">Recording</p>
        <p className="mt-3 text-center font-heading text-[46px] leading-none tracking-[-0.045em] text-[#1a1a1a] tabular-nums">
          {fmtClock(position)}
        </p>
        <p className="mt-2 text-center text-[10.5px] uppercase tracking-[0.16em] text-mu">
          {audioUrl ? "Tap play to listen" : "Loading the recording…"}
        </p>

        <VoiceTimeline position={position} duration={duration} playing={playing} />
      </div>

      <div className="fixed inset-x-3 bottom-3 z-30 md:static md:inset-auto md:mx-auto md:mt-5 md:w-full md:max-w-[560px]">
        <PlayerPill
          position={position}
          duration={duration}
          playing={playing}
          loop={loop}
          onToggle={toggle}
          onSeek={seek}
          onToggleLoop={() => setLoop((v) => !v)}
        />
      </div>

      <p className="mt-3 hidden text-center text-[10.5px] text-mu md:block">
        Saved privately to your notes.
      </p>
    </div>
  );
}