import { useEffect, useState } from "react";
import {Link, useNavigate, useSearchParams} from "react-router-dom";
import { ArrowRight, Lock, Mail, ShieldCheck } from "lucide-react";
import { Backdrop } from "@/components/brand/Backdrop";
import Logo from "@/components/brand/Logo";
import { useAuth } from "@/lib/AuthContext";
import { safeReturnTo } from "@/lib/authReturnTo";
import { loginWithMfa } from "@/lib/authMfaFlow";

const SERVICE_PHOTO = "./brand/welcome-service.jpg";

const VALUES = ["Unity", "Respect", "Excellence", "Integrity", "Reading the Bible"];

export default WelcomePage;

function WelcomePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnTo(searchParams.toString());
  // Signing in lands on the page that asked for it, or the member portal.
  const destination = returnTo === "/" ? "/home" : returnTo;
  const { isAuthenticated, isLoadingAuth } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // Signed-in members go straight on to the app.
  useEffect(() => {
    if (isLoadingAuth || !isAuthenticated) return;
    navigate(destination, { replace: true });
  }, [isAuthenticated, isLoadingAuth, navigate, destination]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await loginWithMfa(email.trim(), password);
      if (result?.access_token) {
        navigate(destination, { replace: true });
        return;
      }
      navigate(`/mfa?returnTo=${encodeURIComponent(destination)}`, { replace: true });
    } catch (signInError) {
      setError(signInError?.message || "Invalid email or password");
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-[100dvh] w-full flex-col overflow-hidden">
      <Backdrop />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 pt-[max(28px,env(safe-area-inset-top))] lg:grid lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-16 lg:px-10 lg:py-16">
        <div className="flex flex-1 flex-col justify-end lg:justify-center">
          <div className="mb-7 flex items-center gap-3.5">
            <Logo size={76} />
          </div>

          <p className="mb-3 flex items-center gap-2.5 text-[9px] font-semibold uppercase tracking-[0.28em] text-[var(--brand)]">
            <span className="h-px w-7 bg-[var(--brand)]" aria-hidden="true" />
            Raising the Lord&rsquo;s Army
          </p>
          <h1 className="gold-title h-display max-w-[18ch] text-[34px] sm:text-[40px] lg:text-[52px]">
            Welcome home to Rise-Up Bible Church.
          </h1>
          <p className="mt-4 max-w-md text-[13px] leading-relaxed text-mu lg:text-[15px]">
            A house of prayer in Osizweni, Newcastle, connecting and equipping believers for the
            effective work of ministry — through preaching, teaching and small-group discipleship,
            so that together we reach the unsaved with the good news.
          </p>
          <p className="mt-3 max-w-md font-serifd text-[15px] leading-snug text-[var(--brand)] lg:text-[17px]">
            Our vision: raising the Lord&rsquo;s Army for the end-time harvest.
          </p>

          <ul className="mt-5 flex max-w-md flex-wrap gap-1.5" aria-label="Our values">
            {VALUES.map((value) => (
              <li
                key={value}
                className="rounded-full border border-[var(--line)] bg-white/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-mu"
              >
                {value}
              </li>
            ))}
          </ul>

          <p className="mt-6 hidden text-[11.5px] leading-relaxed text-mu lg:block">
            Ob63 St, Osizweni A, Newcastle, 2952 · 076 255 0626 · admin@rubcosizweni.org
          </p>
        </div>

        <div className="mt-7 lg:mt-0">
          <div className="splash-photo -mx-6 lg:mx-0">
            <img
              src={SERVICE_PHOTO}
              alt="A pastor and a member sharing a moment at the pulpit during a Rise-Up service"
            />
          </div>

          <div className="splash-card -mt-10 p-5 lg:-mt-16 lg:p-7">
            <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-mu">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--brand-strong)]"
                aria-hidden="true"
              />
              Members
            </p>
            <p className="mb-4 font-serifd text-[22px] leading-snug text-ink lg:text-[26px]">
              Sign in to your church family.
            </p>

            {error ? (
              <p
                role="alert"
                className="mb-3 rounded-[10px] bg-[rgba(194,65,12,0.1)] px-3 py-2 text-[12px] text-[var(--brand)]"
              >
                {error}
              </p>
            ) : null}

            <form onSubmit={submit} className="space-y-3">
              <div>
                <label htmlFor="welcome-email" className="mb-1.5 block text-[11px] text-mu">
                  Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mu"
                    aria-hidden="true"
                  />
                  <input
                    id="welcome-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="ph-input pl-10"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="welcome-password" className="text-[11px] text-mu">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-[11px] text-[var(--brand)] no-underline hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mu"
                    aria-hidden="true"
                  />
                  <input
                    id="welcome-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="ph-input pl-10"
                    required
                  />
                </div>
              </div>

              <button type="submit" disabled={busy} className="btn-primary">
                {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <p className="mt-4 text-center text-[11.5px] text-mu">
              New to the church?{" "}
              <Link to="/register" className="text-[var(--brand)] no-underline hover:underline">
                Create a member account
              </Link>
            </p>
            <p className="mt-3 border-t border-[var(--line-soft)] pt-3 text-[11px] text-mu">
              Psalm 119:105 · KJV
            </p>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-8 w-full border-t border-[var(--line-soft)] bg-[rgba(255,255,255,0.35)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 px-6 py-5 sm:flex-row sm:justify-between lg:px-10">
          <p className="text-[10.5px] uppercase tracking-[0.18em] text-mu">
            Rise-Up Bible Church · Osizweni, Newcastle
          </p>
          <Link
            to="/admin"
            className="group inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/70 px-4 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-mu no-underline transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)]"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Admin portal sign in
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </div>
    </main>
  );
}
