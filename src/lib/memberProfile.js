import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { getMyProfile } from "@/lib/appData";

// Serving roles a member can pick for themselves (the church office sets member_role).
export const SERVING_ROLE_OPTIONS = [
  { value: "member", label: "Member — not serving yet" },
  { value: "usher", label: "Usher" },
  { value: "worship_minister", label: "Worship minister" },
  { value: "media_team", label: "Media team" },
  { value: "children_ministry", label: "Children’s ministry" },
  { value: "youth_ministry", label: "Youth ministry" },
  { value: "hospitality", label: "Hospitality" },
  { value: "prayer_team", label: "Prayer team" },
  { value: "other", label: "Other" },
];

export const PROVINCES = [
  "Gauteng",
  "Western Cape",
  "KwaZulu-Natal",
  "Eastern Cape",
  "Free State",
  "Limpopo",
  "Mpumalanga",
  "North West",
  "Northern Cape",
];

export function servingRoleLabel(value) {
  return SERVING_ROLE_OPTIONS.find((role) => role.value === value)?.label || "Member";
}

// The signed-in member's directory profile — the source of the name shown across the app,
// since the platform account's own full_name can't be edited.
export function useMemberProfile() {
  const { user, isLoadingAuth } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["member-profile", user?.id],
    queryFn: () => getMyProfile(),
    enabled: !!user?.id,
    staleTime: 0,
  });

  return {
    profile: query.data ?? null,
    // Still loading while the session itself resolves or the profile has never been fetched.
    loading: isLoadingAuth || (!!user?.id && query.isPending),
    refreshProfile: () => queryClient.invalidateQueries({ queryKey: ["member-profile"] }),
  };
}

export function displayName(profile, user) {
  return profile?.full_name?.trim() || user?.full_name?.trim() || "Church family";
}

// Just the given name, for greetings.
export function firstName(profile, user) {
  return profile?.first_name?.trim() || displayName(profile, user).split(" ")[0];
}