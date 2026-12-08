import { X } from "lucide-react";

// Right-side drawer for admin forms — paper surface, hairline edge.
export default function Drawer({ open, title, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-[rgba(25,21,16,0.42)] backdrop-blur-[2px]"
      />
      <div className="absolute inset-y-0 right-0 w-full max-w-[440px] overflow-y-auto border-l border-[var(--line)] bg-[var(--surface)] px-5 pb-24 pt-5 shadow-[-24px_0_70px_-30px_rgba(25,21,16,0.5)]">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
          <h2 className="font-serifd text-[24px] font-normal tracking-[-0.02em] text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-[var(--line)] text-mu transition-colors hover:border-ink hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}