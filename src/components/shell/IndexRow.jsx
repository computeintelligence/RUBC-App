import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

// Numbered hairline row: the app's editorial list item.
export default function IndexRow({ index, icon: Icon, label, copy, to, params, trailing, className = "" }) {
  const path = Object.entries(params || {}).reduce(
    (result, [key, value]) => result.replace(`$${key}`, encodeURIComponent(value)),
    to || "",
  );
  const inner = (
    <>
      {index != null ? <span className="index-num">{String(index).padStart(2, "0")}</span> : null}
      {Icon ? (
        <span className="icon-sq">
          <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-serifd text-[16px] leading-tight text-ink">{label}</span>
        {copy ? <span className="mt-1 block truncate text-[11px] text-mu">{copy}</span> : null}
      </span>
      {trailing ?? (
        <ArrowUpRight
          className="h-4 w-4 flex-none text-[var(--brand)] opacity-55 transition-opacity group-hover:opacity-100"
          aria-hidden="true"
        />
      )}
    </>
  );

  if (!to) return <div className={`index-row ${className}`}>{inner}</div>;

  return (
    <Link to={path} className={`index-row group ${className}`}>
      {inner}
    </Link>
  );
}