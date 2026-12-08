import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { Image } from "@/components/ui/image";

const DEFAULT_IMAGE =
  "./brand/welcome-service.jpg";

// Editorial photography for slides the office has not given its own image yet.
const FALLBACK_IMAGES = {
  verse:
    "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=1400&q=80",
  events:
    "https://images.unsplash.com/photo-1529070538774-1843cb3265df?auto=format&fit=crop&w=1400&q=80",
  theme_year:
    "https://images.unsplash.com/photo-1473177104440-ffee2f376098?auto=format&fit=crop&w=1400&q=80",
  theme_month:
    "https://images.unsplash.com/photo-1438032005730-c779502df39b?auto=format&fit=crop&w=1400&q=80"
};

const SLIDE_MS = 8000;

const imageFor = (slide) =>
  slide.image_url || FALLBACK_IMAGES[slide.id] || DEFAULT_IMAGE;

const cardTitle = (slide) =>
  slide.id === "verse"
    ? slide.meta || "Today’s verse"
    : slide.title || slide.meta || slide.eyebrow;

/**
 * The home hero: a cinematic panel that cycles the church's slides (verse of
 * the day, gatherings, theme of the year and of the month). The active slide
 * fills the frame while the other slides wait as portrait cards on the right.
 * The office edits the words in the admin portal; the panel pauses on hover,
 * on focus and for anyone who prefers reduced motion.
 */
export default function HeroSlideshow({ slides }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  useEffect(() => {
    if (index > count - 1) setIndex(0);
  }, [count, index]);

  useEffect(() => {
    if (paused || count < 2) return undefined;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return undefined;
    const timer = setTimeout(
      () => setIndex((i) => (i + 1) % count),
      SLIDE_MS
    );
    return () => clearTimeout(timer);
  }, [paused, count, index]);

  if (!count) return null;

  const active = slides[Math.min(index, count - 1)];
  const go = (step) => setIndex((i) => (i + step + count) % count);
  const longTitle = (active.title || "").length > 64;
  const cards = slides
    .map((slide, i) => ({ slide, i }))
    .filter((entry) => entry.i !== index)
    .slice(0, 3);

  return (
    <section
      className="hero-cine -mx-5 mt-5 md:-mx-8 md:rounded-[32px] lg:mx-0 lg:rounded-[32px]"
      aria-roledescription="carousel"
      aria-label="Church highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="hero-ine-media" aria-hidden="true">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className={`hero-cine-frame ${i === index ? "is-active" : ""}`}
          >
            <Image
              src={imageFor(slide)}
              alt=""
              fittingType="fill"
              className="h-full w-full object-cover"
            />
          </div>
        ))}
        <div className="hero-cine-scrim" />
      </div>

      <div className="relative z-10 flex min-h-[520px] flex-col justify-between px-5 pb-5 pt-7 sm:px-7 md:min-h-[430px] md:px-8 lg:min-h-[480px] lg:px-10 lg:pb-7 lg:pt-9">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between md:gap-6">
          <div
            key={active.id}
            className="hero-fade flex min-w-0 flex-col justify-end md:min-h-[200px] md:max-w-[54%]"
          >
            <span className="inline-flex items-center gap-2.5 text-[9px] font-semibold uppercase tracking-[0.3em] text-[#ff9a55]">
              <span className="h-px w-6 bg-[#ff6600]" aria-hidden="true" />
              {active.eyebrow}
            </span>

            <h2
              className={`mt-4 max-w-[26ch] font-serifd font-light leading-[1.08] tracking-[-0.03em] text-[#f7f2e6] ${
                longTitle
                  ? "text-[23px] sm:text-[27px] lg:text-[30px]"
                  : "text-[30px] sm:text-[36px] lg:text-[44px]"
              }`}
            >
              {active.title}
            </h2>

            {active.body ? (
              <p className="mt-3.5 max-w-[46ch] text-[12px] leading-[1.7] text-[#d8d0c1] sm:text-[12.5px]">
                {active.body}
              </p>
            ) : null}

            {active.lines && active.lines.length ? (
              <ul className="mt-5 max-w-[50ch] space-y-2">
                {active.lines.slice(0, 3).map((line) => (
                  <li
                    key={line.id}
                    className="flex items-baseline gap-3 border-t border-white/10 pt-2 first:border-0 first:pt-0"
                  >
                    <span className="w-[62px] flex-none text-[8.5px] font-semibold uppercase tracking-[0.16em] text-[#ff9a55]">
                      {line.label}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#f2ecdf]">
                      {line.primary}
                    </span>
                    {line.secondary ? (
                      <span className="flex-none text-[10.5px] text-white/55">
                        {line.secondary}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              {active.cta ? (
                <button
                  type="button"
                  onClick={active.cta.onClick}
                  aria-label={active.cta.ariaLabel || active.cta.label}
                  className="group inline-flex h-11 items-center gap-3 rounded-full bg-[#f6f1e6] pl-5 pr-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#141210] transition-colors hover:bg-white"
                >
                  {active.cta.label}
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#141210] text-[#f6f1e6] transition-transform duration-300 group-hover:rotate-45">
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
              ) : null}
              {active.meta ? (
                <span className="text-[9px] font-semibold uppercase tracking-[0.26em] text-[#ffb27a]">
                  {active.meta}
                </span>
              ) : null}
            </div>
          </div>

          {cards.length ? (
            <div
              key={`cards-${active.id}`}
              className="hero-fade -mx-5 flex flex-none gap-2.5 overflow-x-auto px-5 pb-1 md:mx-0 md:overflow-visible md:px-0 md:pb-0"
            >
              {cards.map(({ slide, i }, depth) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Show ${slide.eyebrow}`}
                  className="hero-card relative h-[128px] w-[100px] flex-none overflow-hidden rounded-[14px] text-left md:h-[166px] md:w-[112px] lg:h-[186px] lg:w-[126px]"
                  style={{ opacity: 1 - depth * 0.12 }}
                >
                  <Image
                    src={imageFor(slide)}
                    alt=""
                    fittingType="fill"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span className="hero-card-darken" aria-hidden="true" />
                  <span className="relative z-10 flex h-full flex-col justify-between p-3">
                    <span className="text-[7.5px] font-semibold uppercase leading-tight tracking-[0.18em] text-white/75">
                      {slide.eyebrow}
                    </span>
                    <span className="line-clamp-3 font-serifd text-[15px] leading-[1.15] text-white">
                      {cardTitle(slide)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-7 flex items-center gap-4">
          {count > 1 ? (
            <div className="flex flex-none items-center gap-2">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-[#f7f2e6] transition-colors hover:border-[#ff6600] hover:bg-[#ff6600] hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next slide"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-[#f7f2e6] transition-colors hover:border-[#ff6600] hover:bg-[#ff6600] hover:text-white"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <div className="relative h-px min-w-0 flex-1 overflow-hidden bg-white/20">
            <span
              key={index}
              className="hero-cine-progress"
              style={{
                animationDuration: `${SLIDE_MS}ms`,
                animationPlayState: paused ? "paused" : "running"
              }}
            />
          </div>

          <div className="flex flex-none items-baseline gap-1.5 font-serifd text-[#f7f2e6]">
            <span className="text-[34px] leading-none lg:text-[40px]">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="text-[10px] tracking-[0.22em] text-white/45">
              / {String(count).padStart(2, "0")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
