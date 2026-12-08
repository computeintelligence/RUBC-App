import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { toAppUser } from "@/lib/supabase-user";

/**
 * The visitor, resolved once per page load and cached in React Query.
 * Resolves to `{ user, error }`; an anonymous visitor is `{ user: null, error: null }`.
 */
export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) return { user: null, error: null };

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", data.session.user.id)
      .maybeSingle();
    if (profileError) throw profileError;

    return { user: toAppUser(data.session.user, profile), error: null };
  },
  staleTime: Infinity,
  retry: false,
});

const AuthContext = createContext(null);

/**
 * Client-side Supabase session state shared by the app.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data, error, isPending } = useQuery(authQuery);

  // Sign-in, sign-out and token refresh all re-read the visitor.
  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      queryClient.invalidateQueries({ queryKey: authQuery.queryKey });
    });
    return () => listener.subscription.unsubscribe();
  }, [queryClient]);

  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      isAuthenticated: !!data?.user,
      isLoadingAuth: isPending,
      authError: data?.error ?? (error ? { type: "unknown", message: error.message ?? "Failed to load session" } : null),
      refresh: () => queryClient.fetchQuery({ ...authQuery, staleTime: 0 }),
      logout: async (redirectTo = "/") => {
        queryClient.setQueryData(authQuery.queryKey, { user: null, error: null });
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) throw signOutError;
        const target = redirectTo.startsWith("/") && !redirectTo.startsWith("//") ? redirectTo : "/";
        navigate(target, { replace: true });
      },
      // The welcome page is the only sign-in screen.
      navigateToLogin: () => {
        navigate("/", { replace: true });
      },
    }),
    [data, error, isPending, navigate, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
