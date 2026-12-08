import { useEffect, useState } from "react";
import {Link} from "react-router-dom";
import { Heart } from "lucide-react";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import { R, fmtDate } from "@/lib/format";
import { getMyGiving } from "@/lib/appData";

export default GivingHistory;

function GivingHistory() {
  const [rows, setRows] = useState([]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let alive = true;
    getMyGiving()
      .then((items) => {
        if (alive) {
          setRows(items);
          setState("ready");
        }
      })
      .catch(() => alive && setState("error"));
    return () => {
      alive = false;
    };
  }, []);

  const total = rows.reduce((sum, row) => sum + (row.amount_cents || 0), 0);

  return (
    <div>
      <PageTitle eyebrow="Members portal" title="My giving" subtitle="Your gifts, in one place" />

      {state === "loading" ? (
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[64px] animate-pulse rounded-[22px] bg-white/5" />
          ))}
        </div>
      ) : state === "error" ? (
        <EmptyState
          icon={Heart}
          title="Your giving history didn’t load"
          hint="Check your connection and try again."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No gifts yet"
          hint="When you give through the app, your history appears here with a receipt."
          action={
            <Link to="/give" className="pill-btn mt-2 no-underline">
              Give now
            </Link>
          }
        />
      ) : (
        <>
          <div className="glass mb-4 flex items-center gap-3 p-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(224,173,85,0.14)] text-gold">
              <Heart className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-serifd text-[24px] font-bold text-cream">{R(total / 100)}</p>
              <p className="text-[11px] text-mu">Given through the app</p>
            </div>
          </div>
          <div className="space-y-2.5">
            {rows.map((row) => (
              <div key={row.id} className="glass-row">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-cream">{row.fund}</p>
                  <p className="truncate text-[11px] text-mu">
                    {row.method} · {fmtDate(row.occurred_at)}
                  </p>
                </div>
                <span className="text-[12.5px] font-semibold text-[#5fb36a]">
                  +{R(row.amount_cents / 100)}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}