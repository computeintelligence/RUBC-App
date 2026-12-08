/**
 * The app's user shape, shared by the browser session (AuthContext) and the
 * server middleware. `role` is used for application permission checks; the
 * church role itself is `member_role`.
 */
export function toAppUser(authUser, profile) {
  if (!authUser) return null;
  return {
    id: authUser.id,
    email: authUser.email ?? profile?.email ?? "",
    full_name: profile?.full_name || authUser.user_metadata?.full_name || "",
    role: profile?.member_role === "admin" ? "admin" : "user",
    member_role: profile?.member_role ?? "member",
    status: profile?.status ?? "active",
    avatar_url: profile?.avatar_url || "",
    settings: profile?.settings ?? {},
    joined_at: profile?.joined_at,
    created_date: authUser.created_at,
  };
}
