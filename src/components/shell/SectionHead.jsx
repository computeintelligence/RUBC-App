// Editorial section header: serif label, hairline rule, optional trailing action.
export default function SectionHead({ label, action, className = "" }) {
  return (
    <div className={`mb-3 flex items-baseline gap-3 ${className}`}>
      <h2 className="font-serifd text-[17px] leading-none tracking-[-0.012em] text-ink">{label}</h2>
      <span className="h-px flex-1 bg-[var(--line)]" aria-hidden="true" />
      {action}
    </div>
  );
}