import { Image } from "@/components/ui/image";
import Logo, { LogoMark } from "@/components/brand/Logo";

const SANCTUARY =
  "./brand/welcome-service.jpg";

// Full-screen shell shared by the auth pages: an espresso sanctuary panel beside a bone form column.
export function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="relative flex min-h-[100dvh] bg-[var(--bone)]">
      {/* Left — sanctuary panel */}
      <aside className="relative hidden w-[44%] max-w-[560px] overflow-hidden bg-[#0b0b0b] md:block">
        <Image
          src={SANCTUARY}
          alt=""
          fittingType="fill"
          className="absolute inset-0 h-full w-full opacity-[0.5]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,17,12,0.55),rgba(20,17,12,0.35)_45%,rgba(20,17,12,0.92))]"
        />
        <div className="relative flex h-full flex-col justify-between p-10 xl:p-14">
          <div className="text-[#f4efe3]">
            <LogoMark size={44} tone="light" />
          </div>
          <div>
            <p className="mb-4 text-[9px] font-semibold uppercase tracking-[0.34em] text-[#ff8a3d]">
              Rise-Up Bible Church
            </p>
            <h2 className="font-serifd text-[38px] font-light leading-[1.06] tracking-[-0.03em] text-[#f7f2e6] xl:text-[46px]">
              Raising the
              <br />
              Lord&rsquo;s Army.
            </h2>
            <p className="mt-5 max-w-[30ch] text-[12.5px] leading-relaxed text-[#bdbdbd]">
              Equipping believers for the work of ministry — Scripture, sermons, notes and the
              life of the church, gathered in one place.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[0.24em] text-[#8a8a8a]">
            <span className="h-px w-8 bg-[#ff6600]/60" aria-hidden="true" />
            Psalm 119:105 · KJV
          </div>
        </div>
      </aside>

      {/* Right — form column */}
      <main className="relative flex min-h-[100dvh] flex-1 items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[400px]">
          <div className="mb-7">
            <div className="mb-6 md:hidden">
              <LogoMark size={44} />
            </div>
            <p className="mb-3 flex items-center gap-2.5 text-[9px] font-semibold uppercase tracking-[0.3em] text-[var(--brand)]">
              <span className="h-px w-7 bg-[var(--brand)]" aria-hidden="true" />
              Welcome back
            </p>
            <h1 className="h-display text-[34px] text-ink">{title}</h1>
            {subtitle ? <p className="mt-2 text-[12.5px] text-mu">{subtitle}</p> : null}
          </div>

          <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] p-6 shadow-[0_28px_60px_-46px_rgba(25,21,16,0.55)] sm:p-7">
            {children}
          </div>

          {footer ? <div className="mt-6 text-center text-[12px] text-mu">{footer}</div> : null}
          <div className="mt-8 hidden justify-center md:flex">
            <Logo size={30} />
          </div>
        </div>
      </main>
    </div>
  );
}