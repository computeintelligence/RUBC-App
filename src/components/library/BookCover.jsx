import { BookOpen } from "lucide-react";

/**
 * Book covers.
 *
 * Church uploads carry their own artwork. The Christian classics do not — CCEL
 * publishes no cover images — so each one gets a typographic cover designed
 * here from its title, author and era. The palette follows the era, so the
 * library reads as a shelf of distinct spines rather than a wall of placeholders.
 */

const PALETTES = {
  "Church Fathers": {
    background: "linear-gradient(160deg,#233b63,#16233c)",
    spine: "#0f1a2e",
    ink: "#f6efdf",
    muted: "#c9bda3",
    accent: "#d8b25e",
    rule: "rgba(216,178,94,0.55)",
  },
  Medieval: {
    background: "linear-gradient(160deg,#5a2326,#361316)",
    spine: "#240c0e",
    ink: "#f7ecdb",
    muted: "#d3bda9",
    accent: "#d99a5b",
    rule: "rgba(217,154,91,0.55)",
  },
  Reformation: {
    background: "linear-gradient(160deg,#1f4034,#12261e)",
    spine: "#0b1a14",
    ink: "#f2ecdd",
    muted: "#c2cbb8",
    accent: "#c9a24a",
    rule: "rgba(201,162,74,0.55)",
  },
  Modern: {
    background: "linear-gradient(160deg,#2a2f36,#15181c)",
    spine: "#0b0d10",
    ink: "#f4f1ea",
    muted: "#b8b3a8",
    accent: "#ff6600",
    rule: "rgba(255,102,0,0.6)",
  },
  default: {
    background: "linear-gradient(160deg,#26221c,#141210)",
    spine: "#0a0908",
    ink: "#f4efe5",
    muted: "#c2b7a5",
    accent: "#ff6600",
    rule: "rgba(255,102,0,0.55)",
  },
};

function paletteFor(category) {
  if (PALETTES[category]) return PALETTES[category];
  if (/commentar/i.test(String(category || ""))) return PALETTES.Medieval;
  return PALETTES.default;
}

export default function BookCover({
  src,
  title,
  author,
  category,
  className = "",
  imgClassName = "",
}) {
  if (src) {
    return (
      <div
        className={`relative overflow-hidden rounded-[10px] border border-[rgba(28,25,23,0.12)] bg-[#f3ece1] ${className}`}
      >
        <img
          src={src}
          alt={`Cover of ${title}`}
          loading="lazy"
          className={`h-full w-full object-contain ${imgClassName}`}
        />
      </div>
    );
  }

  const palette = paletteFor(category);

  return (
    <div
      className={`relative overflow-hidden rounded-[10px] border border-[rgba(28,25,23,0.14)] ${className}`}
      style={{ background: palette.background, containerType: "inline-size" }}
    >
      {/* spine */}
      <div
        className="absolute inset-y-0 left-0 w-[8%]"
        style={{ background: palette.spine, boxShadow: "inset -1px 0 0 rgba(255,255,255,0.08)" }}
      />
      {/* frame */}
      <div
        className="absolute bottom-[5%] left-[15%] right-[7%] top-[5%] rounded-[1px] border"
        style={{ borderColor: palette.rule }}
      />

      <div className="relative flex h-full flex-col px-[19%] pb-[9%] pt-[9%]">
        <span
          className="font-sans uppercase"
          style={{
            color: palette.accent,
            fontSize: "clamp(4px, 6.5cqw, 9px)",
            letterSpacing: "0.16em",
            lineHeight: 1.2,
          }}
        >
          {category && category !== "Christian classic" ? category : "Christian classic"}
        </span>

        <div className="mt-auto">
          <div
            className="mb-[6%] h-px w-full"
            style={{ background: palette.rule }}
            aria-hidden="true"
          />
          <p
            className="font-serifd uppercase"
            style={{
              color: palette.ink,
              fontSize: "clamp(6px, 13cqw, 15px)",
              lineHeight: 1.18,
              letterSpacing: "0.02em",
              display: "-webkit-box",
              WebkitLineClamp: 4,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {title}
          </p>
          {author ? (
            <p
              className="font-sans uppercase"
              style={{
                color: palette.muted,
                fontSize: "clamp(4px, 6cqw, 8px)",
                letterSpacing: "0.12em",
                lineHeight: 1.3,
                marginTop: "5%",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {author}
            </p>
          ) : null}
        </div>
      </div>

      <BookOpen
        className="absolute right-[7%] top-[7%] opacity-40"
        style={{ color: palette.accent, width: "9cqw", height: "9cqw" }}
        aria-hidden="true"
      />
    </div>
  );
}
