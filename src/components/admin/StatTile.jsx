export default function StatTile({ label, value, tone = "gold", hint }) {
  const colour =
    tone === "in" ? "text-[#2f7a45]" : tone === "out" ? "text-[#a4453a]" : "text-ink";
  return (
    <div className="glass p-4">
      <p className="text-[8.5px] font-semibold uppercase tracking-[0.24em] text-mu">{label}</p>
      <p className={`mt-2.5 font-serifd text-[28px] font-normal leading-none tracking-[-0.03em] ${colour}`}>
        {value}
      </p>
      {hint ? <p className="mt-2 text-[10.5px] text-mu">{hint}</p> : null}
    </div>
  );
}