import { CalendarDays, Heart, PlayCircle, UserRound } from "lucide-react";
import IndexRow from "@/components/shell/IndexRow";
import SignOutRow from "@/components/shell/SignOutRow";
import UserAvatar from "@/components/member/UserAvatar";
import { useAuth } from "@/lib/AuthContext";
import { displayName, useMemberProfile } from "@/lib/memberProfile";
import { fmtDate } from "@/lib/format";

export default MorePage;

const GROUPS = [
  {
    label: "Church life",
    links: [
      {
        to: "/events",
        label: "Events",
        copy: "Weekly gatherings and what’s coming",
        icon: CalendarDays,
      },
      { to: "/watch", label: "Watch", copy: "Sermons and services", icon: PlayCircle },
    ],
  },
  {
    label: "Your account",
    links: [
      {
        to: "/give",
        label: "Give",
        copy: "Tithe, offering, building and missions",
        icon: Heart,
      },
      {
        to: "/profile",
        label: "Profile and settings",
        copy: "Your account and preferences",
        icon: UserRound,
      },
    ],
  },
];

function MorePage() {
  const { user, logout } = useAuth();
  const { profile } = useMemberProfile();
  const name = displayName(profile, user);

  let counted = 0;

  return (
    <div>
      <div className="member-card-light">
        <img
          src="./brand/mark.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -top-8 w-32 opacity-[0.07]"
        />

        <div className="relative flex items-center gap-4">
          <UserAvatar
            user={{ ...user, full_name: name, avatar_url: profile?.avatar_url || user?.avatar_url }}
            className="h-[62px] w-[62px] text-[18px] shadow-[0_12px_26px_-14px_rgba(124,45,18,0.7)] ring-2 ring-white ring-offset-2 ring-offset-[#fdf1e2]"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.3em] text-[var(--brand)]">
              Members portal
            </p>
            <p className="mt-1.5 truncate font-serifd text-[22px] leading-tight text-ink">
              {name}
            </p>
            <p className="mt-1 truncate text-[11px] text-mu">{user?.email}</p>
          </div>
        </div>

        <div className="relative mt-4 flex items-center justify-between gap-3 border-t border-[rgba(194,65,12,0.18)] pt-3 text-[8.5px] font-semibold uppercase tracking-[0.22em]">
          <span className="text-[var(--brand)]">Rise-Up Bible Church</span>
          <span className="text-mu">{fmtDate(user?.created_date) || "Member"}</span>
        </div>
      </div>

      {GROUPS.map((group) => (
        <section key={group.label} className="mt-8">
          <div className="mb-1 flex items-baseline gap-3">
            <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-mu">
              {group.label}
            </span>
            <span className="h-px flex-1 bg-[var(--line)]" aria-hidden="true" />
          </div>

          <div className="rise-stagger">
            {group.links.map(({ to, label, copy, icon }) => {
              counted += 1;
              return (
                <IndexRow
                  key={to}
                  to={to}
                  index={counted}
                  icon={icon}
                  label={label}
                  copy={copy}
                />
              );
            })}
          </div>
        </section>
      ))}

      <section className="mt-8">
        <div className="mb-1 flex items-baseline gap-3">
          <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-mu">
            Session
          </span>
          <span className="h-px flex-1 bg-[var(--line)]" aria-hidden="true" />
        </div>
        <SignOutRow onSignOut={() => logout("/")} />
      </section>
    </div>
  );
}
