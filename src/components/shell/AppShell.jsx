import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  BookOpen,
  CalendarDays,
  CalendarRange,
  GalleryVerticalEnd,
  Heart,
  Home,
  Library,
  LogOut,
  MoreHorizontal,
  NotebookPen,
  PlayCircle,
  UserRound,
  Users,
  Video,
} from "lucide-react";
import { Backdrop } from "@/components/brand/Backdrop";
import Logo from "@/components/brand/Logo";
import MemberHeaderActions from "@/components/member/MemberHeaderActions";
import UserAvatar from "@/components/member/UserAvatar";
import { useAuth } from "@/lib/AuthContext";
import { displayName, useMemberProfile } from "@/lib/memberProfile";
import { syncMyProfile } from "@/lib/appData";

const MEMBER_NAV = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/bible", label: "Bible", icon: BookOpen },
  { to: "/library", label: "Library", icon: Library },
  { to: "/notes", label: "Notes", icon: NotebookPen },
  { to: "/events", label: "Events", icon: CalendarDays },
  { to: "/watch", label: "Watch", icon: PlayCircle },
  { to: "/give", label: "Give", icon: Heart },
  { to: "/profile", label: "Profile & settings", icon: UserRound },
];

const ADMIN_NAV = [
  { to: "/admin", label: "Dashboard", icon: Home },
  { to: "/admin/hero", label: "Home hero", icon: GalleryVerticalEnd },
  { to: "/admin/members", label: "Members", icon: Users },
  { to: "/admin/library", label: "Library", icon: Library },
  { to: "/admin/media", label: "Media", icon: Video },
  { to: "/admin/events", label: "Events calendar", icon: CalendarRange },
  { to: "/admin/finance", label: "Finance", icon: BarChart3 },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
];

const MOBILE_MEMBER = [
  { to: "/home", label: "Home", icon: Home },
  { to: "/bible", label: "Bible", icon: BookOpen },
  { to: "/library", label: "Library", icon: Library },
  { to: "/notes", label: "Notes", icon: NotebookPen },
  { to: "/more", label: "More", icon: MoreHorizontal },
];

const MOBILE_ADMIN = [
  { to: "/admin", label: "Home", icon: Home },
  { to: "/admin/members", label: "Members", icon: Users },
  { to: "/admin/library", label: "Library", icon: Library },
  { to: "/admin/events", label: "Events", icon: CalendarRange },
  { to: "/admin/more", label: "More", icon: MoreHorizontal },
];

// Admin pages that live behind the mobile More tab.
const ADMIN_MORE_PATHS = ["/admin/more", "/admin/hero", "/admin/media", "/admin/finance", "/admin/notifications"];

// One directory sync per session, even when React mounts the shell twice in dev.
let profileSynced = null;

function isActive(pathname, to) {
  if (to === "/admin") return pathname === "/admin";
  if (to === "/admin/more") return ADMIN_MORE_PATHS.includes(pathname);
  if (to === "/more") return ["/more", "/events", "/watch", "/give", "/profile"].includes(pathname);
  return pathname === to || pathname.startsWith(`${to}/`);
}

function NavLink({ item, active, compact }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      className={`group relative flex items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-[12px] font-medium tracking-[0.01em] no-underline transition-colors ${
        active
          ? "bg-white/[0.07] text-[#f7f3e9]"
          : "text-[#a3a3a3] hover:bg-white/[0.04] hover:text-[#f7f3e9]"
      } ${compact ? "justify-center px-0" : ""}`}
    >
      {active && !compact ? (
        <span
          className="absolute -left-[9px] top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-[#ff6600]"
          aria-hidden="true"
        />
      ) : null}
      <Icon
        className={`h-[16px] w-[16px] ${active ? "text-[#ff8a3d]" : "text-[#8a8a8a] group-hover:text-[#ff8a3d]"}`}
        aria-hidden="true"
      />
      {compact ? null : <span className="truncate">{item.label}</span>}
    </Link>
  );
}

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  const { profile } = useMemberProfile();
  const name = displayName(profile, user);

  // Keep the church directory in step with the signed-in member.
  useEffect(() => {
    if (!user?.id) return;
    profileSynced ??= syncMyProfile().catch((error) => {
      console.error("Could not sync the member directory profile.", error);
    });
  }, [user?.id]);
  const { pathname } = useLocation();
  const isAdminSection = pathname.startsWith("/admin");
  const hideTabs = pathname.startsWith("/notes/");
  const isOnboarding = pathname === "/onboarding";
  // Home carries its own notification bell and profile icon in the greeting header,
  // More shows the member card with the profile, and Profile shows the member's photo.
  const showHeaderActions =
    !isAdminSection && !["/home", "/more", "/profile"].includes(pathname);

  // Onboarding is a focused first step: no navigation, just the form.
  if (isOnboarding) {
    return (
      <div className="relative min-h-[100dvh] w-full">
        <Backdrop />
        <main className="relative z-10 mx-auto w-full max-w-[640px] px-5 py-8 md:py-14">
          {children}
        </main>
      </div>
    );
  }

  const nav = isAdminSection ? ADMIN_NAV : MEMBER_NAV;
  const mobileNav = isAdminSection ? MOBILE_ADMIN : MOBILE_MEMBER;

  async function signOut() {
    await logout("/");
  }

  return (
    <div className="relative min-h-[100dvh] w-full">
      <Backdrop />

      {/* Desktop sidebar — espresso rail */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[268px] flex-col bg-[#0b0b0b] lg:flex">
        <div className="px-5 pb-6 pt-6">
          <Link to="/home" className="block text-[#f4efe3] no-underline" aria-label="Rise-Up Bible Church home">
            <Logo size={84} tone="light" />
          </Link>
        </div>

        <div className="mx-5 mb-3 h-px bg-white/[0.08]" />

        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          <div className="mb-2 px-3.5 text-[8.5px] font-semibold uppercase tracking-[0.3em] text-[#7a7a7a]">
            {isAdminSection ? "Church office" : "Members"}
          </div>
          <div className="space-y-0.5">
            {nav.map((item) => (
              <NavLink key={item.to} item={item} active={isActive(pathname, item.to)} />
            ))}
          </div>
        </nav>

        <div className="border-t border-white/[0.08] p-3">
          <div className="flex items-center gap-3 rounded-[12px] px-2 py-2">
            <UserAvatar
              user={{ ...user, full_name: name }}
              className="h-9 w-9 bg-[#1f1f1f]"
              textClassName="text-[11px] text-[#ffe2cc]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-semibold text-[#f4efe3]">
                {name}
              </p>
              <p className="truncate text-[10px] text-[#8a8a8a]">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-white/10 text-[#c4c4c4] transition-colors hover:border-[#ff6600]/60 hover:text-[#ffb27a]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Tablet rail */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[78px] flex-col items-center bg-[#0b0b0b] py-6 md:flex lg:hidden">
        <Link to="/home" aria-label="Rise-Up Bible Church home">
          <Logo size={44} withWordmark={false} tone="light" />
        </Link>
        <div className="my-5 h-px w-6 bg-white/[0.12]" />
        <nav className="flex-1 space-y-1 overflow-y-auto px-2">
          {nav.map((item) => (
            <NavLink key={item.to} item={item} active={isActive(pathname, item.to)} compact />
          ))}
        </nav>
        <button
          type="button"
          onClick={signOut}
          aria-label="Sign out"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-[#c4c4c4] transition-colors hover:text-[#ffb27a]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
        </button>
      </aside>

      <main className="relative z-10 md:pl-[78px] lg:pl-[268px]">
        <div className="mx-auto w-full max-w-[1180px] px-5 pb-[108px] pt-6 md:px-8 md:pb-14 lg:px-12 lg:pt-10">
          {showHeaderActions ? (
            <div className="mb-5 flex items-center justify-between gap-3">
              <Link
                to="/home"
                aria-label="Rise-Up Bible Church home"
                className="flex items-center gap-2.5 text-left no-underline md:hidden"
              >
                <Logo size={44} />
              </Link>
              <MemberHeaderActions />
            </div>
          ) : (
            <Link
              to="/home"
              aria-label="Rise-Up Bible Church home"
              className="mb-5 flex w-full items-center justify-start gap-2.5 text-left no-underline md:hidden"
            >
              <Logo size={44} />
            </Link>
          )}
          {children}
        </div>
      </main>

      {/* Mobile floating tab bar */}
      {hideTabs ? null : (
        <nav
          aria-label="Primary"
          className="safe-bottom fixed inset-x-3 bottom-3 z-30 flex items-stretch gap-0.5 rounded-[22px] border border-white/[0.07] bg-[#0b0b0b]/[0.97] p-1.5 shadow-[0_28px_54px_-22px_rgba(20,17,12,0.8)] backdrop-blur-xl md:hidden"
        >
          {mobileNav.map((item) => {
            const active = isActive(pathname, item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-1 flex-col items-center gap-1.5 rounded-[16px] py-2 text-[8.5px] font-semibold uppercase tracking-[0.1em] no-underline transition-colors ${
                  active ? "text-[#ffb27a]" : "text-[#8f8f8f]"
                }`}
              >
                <span
                  className={`absolute top-0 h-[2px] w-5 rounded-full transition-opacity ${
                    active ? "bg-[#ff6600] opacity-100" : "opacity-0"
                  }`}
                  aria-hidden="true"
                />
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}