// "Giving, last 6 months" bar chart — plain bars on the brand palette.
export default function GivingChart({ rows = [] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div>
      <div className="flex h-[118px] items-end gap-3">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className="w-full rounded-t-[4px] bg-gradient-to-t from-[rgba(138,106,52,0.16)] to-[#c2410c] transition-[height] duration-500"
              style={{ height: `${Math.max(4, (row.value / max) * 100)}px` }}
              title={`${row.label}: R${Math.round(row.value / 100).toLocaleString("en-ZA")}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex gap-3">
        {rows.map((row) => (
          <span key={row.label} className="flex-1 text-center text-[9.5px] uppercase tracking-[0.1em] text-mu">
            {row.label}
          </span>
        ))}
      </div>
    </div>
  );
}