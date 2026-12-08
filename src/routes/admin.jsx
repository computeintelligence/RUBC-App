import { useState } from "react";
import {Link, Outlet} from "react-router-dom";
import { Lock } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, SubmitButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AppShell from "@/components/shell/AppShell";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

// The church office is a shared door: one password, no member account. The password
// belongs to a single office account in Supabase, so the database still knows exactly
// who is writing, and the password itself never ships in the browser bundle.
const OFFICE_EMAIL = "office@rubcosizweni.com";
const UNLOCK_KEY = "rubc-office-unlocked";

function unlockedThisSession() {
  try {
    return window.sessionStorage.getItem(UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
}

export default AdminLayout;

function AdminLayout() {
  const { user, isLoadingAuth, refresh } = useAuth();
  const [unlocked, setUnlocked] = useState(unlockedThisSession);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: OFFICE_EMAIL,
      password,
    });
    if (signInError) {
      setError("That password is not correct.");
      setBusy(false);
      return;
    }
    window.sessionStorage.setItem(UNLOCK_KEY, "1");
    await refresh();
    setPassword("");
    setBusy(false);
    setUnlocked(true);
  }

  if (isLoadingAuth) {
    return <div className="min-h-[100dvh] bg-[var(--bone)]" aria-label="Checking access" />;
  }

  if (!unlocked || !user) {
    return (
      <AuthLayout
        title="Church office"
        subtitle="Enter the office password to open the admin portal."
        footer={
          <Link to="/" className="text-gold hover:underline">
            Back to sign in
          </Link>
        }
      >
        <AuthError>{error}</AuthError>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="office-password">Password</Label>
            <div className="relative">
              <Lock
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="office-password"
                type="password"
                autoComplete="current-password"
                autoFocus
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 pl-10"
                required
              />
            </div>
          </div>
          <SubmitButton busy={busy} busyLabel="Opening...">
            Open the church office
          </SubmitButton>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
