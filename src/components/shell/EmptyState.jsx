export default function EmptyState({ icon: Icon, title, hint, action, tone = "dark" }) {
  const light = tone === "ivory";
  return (
    <div
      className={
      light ?
      "ivory-card flex flex-col items-center gap-2.5 px-6 py-9 text-center" :
      "glass flex flex-col items-center gap-2.5 px-6 py-9 text-center"
      }>
      
      {Icon ?
      <span
        className={
        light ?
        "flex h-11 w-11 items-center justify-center rounded-[12px] bg-[rgba(138,106,52,0.1)] text-[var(--ivory-accent)]" :
        "flex h-11 w-11 items-center justify-center rounded-[12px] bg-[rgba(214,185,129,0.1)] text-gold"
        }>
        
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span> :
      null}
      <p
        className={
        light ?
        "font-serifd text-[18px] font-semibold tracking-[-0.01em] text-cocoa text-[hsl(var(--card-foreground))]" :
        "font-serifd text-[18px] font-semibold tracking-[-0.01em]"
        }>
        
        {title}
      </p>
      {hint ?
      <p className="max-w-sm text-[12px] text-mu">{hint}</p> :
      null}
      {action}
    </div>);

}