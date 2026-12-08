import { LogOut } from "lucide-react";

// The editorial list row used for signing out of the portal.
export default function SignOutRow({ onSignOut }) {
  return (
    <button type="button" onClick={onSignOut} className="index-row group w-full text-left">
      <span className="icon-sq">
        <LogOut className="h-[17px] w-[17px]" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-serifd text-[16px] leading-tight text-ink">Sign out</span>
        <span className="mt-1 block truncate text-[11px] text-mu">
          Close this session on this device
        </span>
      </span>
    </button>
  );
}
