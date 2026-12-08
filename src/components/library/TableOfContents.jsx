import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/** The reader's table-of-contents drawer. */
export default function TableOfContents({ open, onOpenChange, sections, currentIndex, onSelect }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        className="w-[88vw] max-w-[380px] overflow-y-auto border-r border-[var(--line)] bg-[var(--surface)] px-4 pb-16 pt-5"
      >
        <SheetHeader className="mb-4 border-b border-[var(--line)] pb-3 text-left">
          <SheetTitle className="font-serifd text-[22px] font-normal tracking-[-0.02em] text-ink">
            Contents
          </SheetTitle>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mu">
            {sections.length} sections
          </p>
        </SheetHeader>

        {sections.length === 0 ? (
          <p className="text-[12px] leading-relaxed text-mu">
            This work has no chapter list yet.
          </p>
        ) : (
          <div className="space-y-0.5">
            {sections.map((section, index) => {
              const active = index === currentIndex;
              return (
                <button
                  key={section.slug}
                  type="button"
                  onClick={() => onSelect(index)}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors ${
                    active
                      ? "bg-[rgba(255,102,0,0.1)] text-[var(--brand)]"
                      : "text-[hsl(var(--foreground))] hover:bg-[var(--surface-2)]"
                  }`}
                >
                  <span
                    className={`mt-0.5 w-6 flex-none text-right text-[9.5px] font-semibold tabular-nums ${
                      active ? "text-[var(--brand)]" : "text-mu"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="text-[12px] leading-snug">{section.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
