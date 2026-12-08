import { useEffect } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import AppShell from "@/components/shell/AppShell";
import { useAuth } from "@/lib/AuthContext";
import { useMemberProfile } from "@/lib/memberProfile";
import { currentPath } from "@/lib/authReturnTo";

export default AuthedLayout;

function AuthedLayout() {
  const { user, isLoadingAuth, authError } = useAuth();
  const { profile, loading } = useMemberProfile();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const onOnboarding = pathname === "/onboarding";

  // New members finish their profile once after signing up; nothing else opens until they do.
  useEffect(() => {
    if (loading || !user || authError) return;
    const complete = !!profile?.onboarding_complete;
    if (!complete && !onOnboarding) navigate("/onboarding", { replace: true });
    else if (complete && onOnboarding) navigate("/home", { replace: true });
  }, [loading, profile, onOnboarding, navigate, user, authError]);

  if (isLoadingAuth || loading) {
    return <div className="min-h-[100dvh] bg-[var(--bone)]" aria-label="Checking access" />;
  }
  if (authError) {
    return <div role="alert" className="p-6 text-center">{authError.message}</div>;
  }
  if (!user) {
    // Keep the destination so the welcome page can return here after sign-in.
    return <Navigate to={`/?returnTo=${encodeURIComponent(currentPath())}`} replace />;
  }
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}