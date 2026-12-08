import { useEffect, useRef, useState } from "react";
import { PlayCircle, Video } from "lucide-react";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import { Image } from "@/components/ui/image";
import { useList } from "@/lib/useList";
import { durationLabel, youtubeId, youtubeThumb } from "@/lib/media";

export default WatchPage;

function WatchPage() {
  const media = useList("MediaItem", { published: true }, { sort: "-created_date", realtime: true });
  const [activeId, setActiveId] = useState(null);
  const videoRef = useRef(null);
  const lastSaved = useRef(0);

  const active = media.items.find((m) => m.id === activeId) || media.items[0];
  const ytId = active ? youtubeId(active.youtube_url) : null;
  const progressKey = active ? `ph-watch-${active.id}` : "";

  // Remember where the member stopped watching.
  useEffect(() => {
    if (!active?.file_url || !videoRef.current) return;
    try {
      const saved = Number(localStorage.getItem(`ph-watch-${active.id}`) || 0);
      if (saved > 3) videoRef.current.currentTime = saved;
    } catch {
      // ignore
    }
  }, [active?.id, active?.file_url]);

  const rememberProgress = (event) => {
    if (!progressKey) return;
    const now = Date.now();
    if (now - lastSaved.current < 5000) return;
    lastSaved.current = now;
    try {
      localStorage.setItem(progressKey, String(Math.floor(event.currentTarget.currentTime)));
    } catch {
      // ignore
    }
  };

  return (
    <div>
      <PageTitle eyebrow="Members portal" title="Watch" subtitle="Sermons and services" />

      {media.loading ? (
        <div className="glass h-[260px] animate-pulse" />
      ) : media.error ? (
        <EmptyState
          icon={Video}
          title="The sermons didn’t load"
          hint={media.error}
          action={
            <button type="button" className="pill-btn mt-2" onClick={media.reload}>
              Try again
            </button>
          }
        />
      ) : media.items.length === 0 ? (
        <EmptyState
          icon={Video}
          title="No sermons published yet"
          hint="The church office publishes sermons and services in Media — they’ll appear here as soon as they’re live."
        />
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-6">
          <div className="min-w-0">
            <div className="glass overflow-hidden p-2.5">
              <div className="relative aspect-video w-full overflow-hidden rounded-[18px] bg-black">
                {active?.source === "youtube" && ytId ? (
                  <iframe
                    key={active.id}
                    title={active.title}
                    src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full"
                  />
                ) : active?.source === "upload" && active?.file_url ? (
                  <video
                    ref={videoRef}
                    key={active.id}
                    src={active.file_url}
                    controls
                    playsInline
                    poster={active.thumbnail_url || undefined}
                    onTimeUpdate={rememberProgress}
                    className="h-full w-full"
                  >
                    <track kind="captions" />
                  </video>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
                    <PlayCircle className="h-8 w-8 text-gold" aria-hidden="true" />
                    <p className="px-6 text-[12px] text-mu">
                      This sermon has no video attached yet. The church office can add a YouTube
                      link or upload the file in Media.
                    </p>
                  </div>
                )}
              </div>
              <div className="flex items-start gap-3 px-2 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-cream">{active?.title}</p>
                  <p className="mt-0.5 text-[11.5px] text-mu">
                    {active?.description || "Rise-Up Bible Church"}
                  </p>
                </div>
                <span className="tag flex-none">
                  {active?.source === "upload" ? "Uploaded" : "YouTube"}
                </span>
              </div>
            </div>

            <h2 className="mb-2 mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-mu">
              Latest
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {media.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  className={`glass flex items-center gap-3 p-2.5 text-left transition-colors ${
                    item.id === active?.id ? "!border-gold" : ""
                  }`}
                >
                  <span className="h-[54px] w-[86px] flex-none overflow-hidden rounded-[10px] bg-gradient-to-br from-[#24211b] to-[#0f0e0c]">
                    {item.thumbnail_url || youtubeThumb(item.youtube_url) ? (
                      <Image
                        src={item.thumbnail_url || youtubeThumb(item.youtube_url)}
                        alt=""
                        className="h-full w-full object-cover"
                        fittingType="fill"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center">
                        <PlayCircle className="h-5 w-5 text-gold" aria-hidden="true" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-semibold text-cream">
                      {item.title}
                    </span>
                    <span className="block truncate text-[10.5px] text-mu">
                      {durationLabel(item.duration_s) || item.source}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <aside className="mt-5 lg:mt-0">
            <div className="glass p-4">
              <h2 className="mb-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-mu">
                Playlist
              </h2>
              <ul className="space-y-1.5">
                {media.items.map((item, index) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-[14px] px-2.5 py-2 text-left transition-colors ${
                        item.id === active?.id ? "bg-[rgba(138,106,52,0.12)]" : "hover:bg-[rgba(25,21,16,0.04)]"
                      }`}
                    >
                      <span className="w-4 text-[10px] text-mu">{index + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11.5px] text-cream">{item.title}</span>
                        <span className="block text-[10px] text-mu">
                          {durationLabel(item.duration_s) || "Watch"}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}