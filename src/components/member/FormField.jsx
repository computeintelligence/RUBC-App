// One labelled field in the profile forms, with an optional hint line.
export default function FormField({ label, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-mu">
        {label}
      </span>
      {children}
      {hint ? <span className="mt-1 block text-[10.5px] text-mu">{hint}</span> : null}
    </label>
  );
}