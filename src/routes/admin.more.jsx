import { BarChart3, Bell, GalleryVerticalEnd, Video } from "lucide-react";
import PageTitle from "@/components/shell/PageTitle";
import IndexRow from "@/components/shell/IndexRow";
import SignOutRow from "@/components/shell/SignOutRow";
import { useAuth } from "@/lib/AuthContext";

export default AdminMore;

const GROUPS = [
  {
    label: "Church content",
    links: [
      {
        to: "/admin/hero",
        label: "Home hero",
        copy: "Slides on the member home screen",
        icon: GalleryVerticalEnd,
      },
      { to: "/admin/media", label: "Media", copy: "Sermons and service recordings", icon: Video },
    ],
  },
  {
    label: "Church office",
    links: [
      {
        to: "/admin/finance",
        label: "Finance",
        copy: "Giving, income and expenses",
        icon: BarChart3,
      },
      {
        to: "/admin/notifications",
        label: "Notifications",
        copy: "Send a church update to members",
        icon: Bell,
      },
    ],
  },
];

function AdminMore() {
  const { logout } = useAuth();
  let counted = 0;

  return (
    <div>
      <PageTitle
        eyebrow="Church office"
        title="More"
        subtitle="Everything else in the admin portal, and signing out."
      />

      {GROUPS.map((group) => (
        <section key={group.label} className="mt-7">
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
                <IndexRow key={to} to={to} index={counted} icon={icon} label={label} copy={copy} />
              );
            })}
          </div>
        </section>
      ))}

      <section className="mt-7">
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
