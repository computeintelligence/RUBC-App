import { Link } from "react-router-dom";
import NotificationBell from "@/components/member/NotificationBell";
import UserAvatar from "@/components/member/UserAvatar";
import { useAuth } from "@/lib/AuthContext";
import { displayName, useMemberProfile } from "@/lib/memberProfile";

// Notifications and the member's profile shortcut, shown in the page header.
export default function MemberHeaderActions() {
  const { user } = useAuth();
  const { profile } = useMemberProfile();

  return (
    <div className="ml-auto flex flex-none items-center gap-2">
      <NotificationBell />
      <Link
        to="/profile"
        aria-label="Your profile and settings"
        className="rounded-full ring-1 ring-[var(--line)] transition-opacity hover:opacity-85"
      >
        <UserAvatar
          user={{ ...user, full_name: displayName(profile, user), avatar_url: profile?.avatar_url || user?.avatar_url }}
          className="h-10 w-10"
          textClassName="text-[11px]"
        />
      </Link>
    </div>
  );
}
