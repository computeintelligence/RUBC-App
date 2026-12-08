import { useEffect, useState } from "react";
import {Link} from "react-router-dom";
import { Heart, Info, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import { useList } from "@/lib/useList";
import { R } from "@/lib/format";
import { recordDonation } from "@/lib/appData";

export default GivePage;

const PRESETS = [100, 200, 500, 1000];
const FALLBACK_FUNDS = ["Tithe", "Offering", "Building Fund", "Missions"];
const METHODS = ["Card", "Instant EFT", "Mobile wallet"];

function GivePage() {
  const funds = useList("Fund", { active: true }, { sort: "sort" });
  const [amount, setAmount] = useState(200);
  const [custom, setCustom] = useState("");
  const [fund, setFund] = useState("Tithe");
  const [method, setMethod] = useState("Card");
  const [busy, setBusy] = useState(false);

  const fundNames = funds.items.length ? funds.items.map((f) => f.name) : FALLBACK_FUNDS;

  useEffect(() => {
    if (!fundNames.includes(fund)) setFund(fundNames[0] || "Tithe");
  }, [fundNames, fund]);

  const give = async () => {
    const rands = custom ? Number(custom) : amount;
    const amountCents = Math.round(rands * 100);
    if (!amountCents || amountCents < 100) {
      toast("Enter an amount of at least R1.");
      return;
    }
    setBusy(true);
    try {
      const result = await recordDonation({ amountCents, fund, method });
      toast(`Thank you for giving ${R(result.amountCents / 100)}`, {
        description: `${result.fund} · a receipt is on its way to your inbox.`
      });
      setCustom("");
    } catch (error) {
      toast(error?.message || "The gift couldn’t be recorded. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageTitle eyebrow="Members portal" title="Give" subtitle="Thank you for sowing" />

      <div className="lg:grid lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:gap-6">
        <div className="glass p-4 md:p-5">
          <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
            {PRESETS.map((value) =>
            <button
              key={value}
              type="button"
              data-on={!custom && amount === value}
              onClick={() => {
                setAmount(value);
                setCustom("");
              }}
              className="chip"
              aria-pressed={!custom && amount === value}>
              
                {R(value)}
              </button>
            )}
          </div>

          <label htmlFor="custom-amount" className="mb-1.5 block text-[11px] text-mu">
            Other amount (R)
          </label>
          <input
            id="custom-amount"
            type="number"
            min="1"
            inputMode="decimal"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder={String(amount)}
            className="ph-input mb-3" />
          

          <label htmlFor="fund" className="mb-1.5 block text-[11px] text-mu">
            Fund
          </label>
          <select
            id="fund"
            value={fund}
            onChange={(e) => setFund(e.target.value)}
            className="ph-input mb-3">
            
            {fundNames.map((name) =>
            <option key={name} value={name}>
                {name}
              </option>
            )}
          </select>

          <p className="mb-1.5 text-[11px] text-mu">Payment method</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {METHODS.map((m) =>
            <button
              key={m}
              type="button"
              data-on={method === m}
              onClick={() => setMethod(m)}
              className="chip"
              aria-pressed={method === m}>
              
                {m}
              </button>
            )}
          </div>

          <p className="mb-3 font-serifd text-[22px] font-bold text-[hsl(var(--foreground))]">
            {R(custom ? Number(custom) || 0 : amount)}
          </p>

          <button type="button" onClick={give} disabled={busy} className="btn-primary">
            {busy ? "Recording your gift…" : `Give ${R(custom ? Number(custom) || 0 : amount)}`}
          </button>

          <p className="mt-3 flex items-start gap-2 text-[10.5px] leading-relaxed text-mu">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-none text-gold" aria-hidden="true" />
            Sandbox payments: no card is charged in this build. The gift is recorded in Finance with
            a receipt email, ready to be connected to a live ZAR provider.
          </p>
        </div>

        <aside className="mt-5 space-y-3 lg:mt-0">
          <div className="glass p-4">
            <div className="flex items-center gap-2">
              <Heart className="h-4 w-4 text-gold" aria-hidden="true" />
              <h2 className="text-[10px] font-bold uppercase tracking-[0.18em] text-mu">
                Your giving
              </h2>
            </div>
            <p className="mt-2 font-serifd text-[21px] font-bold text-[hsl(var(--foreground))]">
              Every gift reaches the fund you choose.
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-mu">
              Gifts made here appear in the church’s Finance ledger with the source marked as app.
            </p>
            <Link to="/giving-history" className="pill-btn mt-3 no-underline">
              See my giving history
            </Link>
          </div>

          <div className="glass p-4">
            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-mu">
              <Info className="mt-0.5 h-3.5 w-3.5 flex-none text-gold" aria-hidden="true" />
              “Every man according as he purposeth in his heart, so let him give; not grudgingly, or
              of necessity: for God loveth a cheerful giver.” — 2 Corinthians 9:7
            </p>
          </div>
        </aside>
      </div>
    </div>);

}