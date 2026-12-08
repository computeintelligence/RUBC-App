// Editorial page header: bronze eyebrow, oversized serif title, hairline rule.
export default function PageTitle({ eyebrow, title, subtitle, actions }) {
  return (
    <header className="relative mb-7 border-b border-[var(--line)] pb-5 text-left">
      <span
        aria-hidden="true"
        className="absolute -bottom-[2.5px] left-0 h-[5px] w-[5px] rotate-45 bg-[var(--brand)]"
      />
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow ? (
            <p className="mb-2.5 text-left text-[9px] font-semibold uppercase tracking-[0.3em] text-[var(--brand)]">
              {eyebrow}
            </p>
          ) : null}
          <h1 className="h-display truncate text-[33px] leading-[1.01] tracking-[-0.038em] text-ink lg:text-[46px]">
            {title}
          </h1>
        </div>
        {actions ? <div className="flex flex-none items-center gap-2 pb-1">{actions}</div> : null}
      </div>
      {subtitle ? (
        <p className="mt-3 max-w-[54ch] text-[12.5px] leading-relaxed text-mu">{subtitle}</p>
      ) : null}
    </header>
  );
}