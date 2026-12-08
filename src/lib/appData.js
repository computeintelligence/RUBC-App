import { supabase } from "@/lib/supabase";
import { getSupabaseRedirectUrl } from "@/lib/supabaseRedirect";

async function currentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error("Sign in to continue.");
  return data.user;
}

async function findMember(user) {
  const byUser = await supabase
    .from("members")
    .select("*")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();
  if (byUser.error) throw byUser.error;
  if (byUser.data) return byUser.data;

  const email = String(user.email || "").toLowerCase();
  if (!email) return null;
  const byEmail = await supabase
    .from("members")
    .select("*")
    .eq("email", email)
    .limit(1)
    .maybeSingle();
  if (byEmail.error) throw byEmail.error;
  return byEmail.data;
}

export async function getMyProfile() {
  return findMember(await currentUser());
}

export async function syncMyProfile() {
  const user = await currentUser();
  const email = String(user.email || "").toLowerCase();
  const payload = {
    user_id: user.id,
    email,
    avatar_url: user.user_metadata?.avatar_url || "",
  };
  const existing = await findMember(user);
  if (existing) {
    const patch = existing.full_name
      ? payload
      : { ...payload, full_name: user.user_metadata?.full_name || "" };
    const { error } = await supabase.from("members").update(patch).eq("id", existing.id);
    if (error) throw error;
    return { ok: true, id: existing.id };
  }

  const { data, error } = await supabase
    .from("members")
    .insert({
      ...payload,
      full_name: user.user_metadata?.full_name || "",
      member_role: "member",
      status: "active",
      joined_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error) throw error;
  return { ok: true, id: data.id };
}

export async function saveMyProfile(data) {
  const user = await currentUser();
  const email = String(user.email || "").toLowerCase();
  const patch = {
    first_name: data.first_name.trim(),
    last_name: data.last_name.trim(),
    full_name: `${data.first_name.trim()} ${data.last_name.trim()}`.trim(),
    phone: data.phone || "",
    address_line1: data.address_line1 || "",
    address_line2: data.address_line2 || "",
    city: data.city || "",
    province: data.province || "",
    postal_code: data.postal_code || "",
    serving_role: data.serving_role || "member",
    onboarding_complete: true,
  };
  const existing = await findMember(user);
  const result = existing
    ? await supabase
        .from("members")
        .update({ ...patch, user_id: user.id, email })
        .eq("id", existing.id)
        .select("*")
        .single()
    : await supabase
        .from("members")
        .insert({
          ...patch,
          user_id: user.id,
          email,
          member_role: "member",
          status: "active",
          joined_at: new Date().toISOString(),
        })
        .select("*")
        .single();
  if (result.error) throw result.error;
  return result.data;
}

export async function updateMember({ memberId, memberRole, status }) {
  const patch = {};
  if (memberRole) patch.member_role = memberRole;
  if (status) patch.status = status;
  if (!Object.keys(patch).length) return { ok: true };
  const { data, error } = await supabase
    .from("members")
    .update(patch)
    .eq("id", memberId)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Member not found.");
  return { ok: true };
}

export async function inviteMember({ email, memberRole }) {
  const normalizedEmail = email.trim().toLowerCase();
  const { error: emailError } = await supabase.auth.signInWithOtp({
    email: normalizedEmail,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: getSupabaseRedirectUrl("/home"),
    },
  });
  if (emailError) throw emailError;

  const { data: existing, error: lookupError } = await supabase
    .from("members")
    .select("id")
    .eq("email", normalizedEmail)
    .limit(1)
    .maybeSingle();
  if (lookupError) throw lookupError;
  const result = existing
    ? await supabase
        .from("members")
        .update({ member_role: memberRole, status: "active" })
        .eq("id", existing.id)
    : await supabase.from("members").insert({
        email: normalizedEmail,
        full_name: "",
        member_role: memberRole,
        status: "active",
        joined_at: new Date().toISOString(),
      });
  if (result.error) throw result.error;
  return { ok: true };
}

export async function recordDonation({ amountCents, fund, method, note }) {
  const user = await currentUser();
  const { data, error } = await supabase
    .from("transactions")
    .insert({
      type: "income",
      amount_cents: amountCents,
      currency: "ZAR",
      fund,
      description: note?.trim() ? note.trim() : `${fund} gift`,
      method,
      status: "completed",
      source: "app",
      occurred_at: new Date().toISOString(),
      donor_name: user.user_metadata?.full_name || user.email,
      donor_email: user.email,
    })
    .select("id")
    .single();
  if (error) throw error;
  return { ok: true, id: data.id, amountCents, fund };
}

export async function getMyGiving() {
  const user = await currentUser();
  const { data, error } = await supabase
    .from("transactions")
    .select("id,amount_cents,fund,method,occurred_at,status")
    .eq("donor_email", user.email)
    .eq("source", "app")
    .order("occurred_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}
