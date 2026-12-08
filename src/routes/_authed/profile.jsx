import { useEffect, useRef, useState } from "react";
import {Link} from "react-router-dom";
import { Camera, LogOut, X } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import ProfileForm from "@/components/member/ProfileForm";
import { Image } from "@/components/ui/image";
import { useAuth } from "@/lib/AuthContext";
import { displayName, servingRoleLabel, useMemberProfile } from "@/lib/memberProfile";
import { fmtDate, initials } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import { getSupabaseRedirectUrl } from "@/lib/supabaseRedirect";
import { uploadFile, signedUrl } from "@/lib/storage";

export default ProfilePage;

function ProfilePage() {
  const { user, refresh, logout } = useAuth();
  const { profile, loading } = useMemberProfile();
  const [uploading, setUploading] = useState(false);
  const [photoUrl, setPhotoUrl] = useState("");
  const photoInput = useRef(null);

  const name = displayName(profile, user);

  // Stored privately: mint a short-lived link whenever the profile opens.
  useEffect(() => {
    const uri = user?.avatar_url;
    if (!uri) {
      setPhotoUrl("");
      return undefined;
    }
    if (/^https?:\/\//.test(uri)) {
      setPhotoUrl(uri);
      return undefined;
    }
    let active = true;
    signedUrl(supabase, uri, 3600).
    then(({ signed_url }) => active && setPhotoUrl(signed_url)).
    catch(() => active && setPhotoUrl(""));
    return () => {
      active = false;
    };
  }, [user?.avatar_url]);

  const settings = user?.settings || {};

  const updateSettings = async (patch) => {
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ settings: { ...settings, ...patch } })
        .eq("id", user.id);
      if (error) throw error;
      await refresh();
      toast("Settings saved");
    } catch {
      toast("Couldn’t save that setting.");
    }
  };

  const uploadPhoto = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("Please choose an image file.");
      return;
    }
    setUploading(true);
    try {
      const { file_uri } = await uploadFile(supabase, file, "private");
      const { error } = await supabase.from("profiles").update({ avatar_url: file_uri }).eq("id", user.id);
      if (error) throw error;
      await refresh();
      toast("Photo updated");
    } catch {
      toast("Couldn’t upload that photo. Try a smaller image.");
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async () => {
    if (!user?.avatar_url) return;
    setUploading(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: "" })
        .eq("id", user.id);
      if (error) throw error;
      setPhotoUrl("");
      await refresh();
      toast("Photo removed");
    } catch {
      toast("Couldn’t remove that photo.");
    } finally {
      setUploading(false);
    }
  };

  const sendPasswordReset = async () => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: getSupabaseRedirectUrl("/reset-password"),
      });
      if (error) throw error;
    } catch {
      toast("Couldn’t send the password reset email. Try again later.");
      return;
    }
    toast("Password reset email sent", { description: `Check ${user.email}.` });
  };

  return (
    <div>
      <PageTitle eyebrow="Members portal" title="Profile" subtitle="Your details, contact and preferences" />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:gap-6">
        <div className="space-y-5">
          <div className="glass p-5">
            <div className="relative mx-auto mb-3 h-[84px] w-[84px]">
              {photoUrl ?
              <Image
                src={photoUrl}
                alt={`${name}’s photo`}
                fittingType="fill"
                className="h-full w-full rounded-full object-cover ring-1 ring-[var(--line)]" /> :

              <span className="avatar flex h-full w-full text-[26px]">{initials(name)}</span>
              }
              <button
                type="button"
                onClick={() => photoInput.current?.click()}
                disabled={uploading}
                aria-label="Upload a profile photo"
                className="absolute -bottom-0.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_6px_14px_-8px_rgba(25,21,16,0.6)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-50">
                
                <Camera className="h-[15px] w-[15px]" aria-hidden="true" />
              </button>
              {user?.avatar_url ?
              <button
                type="button"
                onClick={removePhoto}
                disabled={uploading}
                aria-label="Remove profile photo"
                className="absolute -bottom-0.5 -left-0.5 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_6px_14px_-8px_rgba(25,21,16,0.6)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-50">

                <X className="h-[15px] w-[15px]" aria-hidden="true" />
              </button> :
              null}
              
              <input
                ref={photoInput}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  uploadPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }} />
              
            </div>
            <p className="text-center font-serifd text-[24px] font-bold text-ink">{name}</p>
            <p className="mt-1 text-center text-[11.5px] text-mu">
              {user?.email} · Member since {fmtDate(profile?.joined_at || user?.created_date) || "2021"}
            </p>
            <p className="mt-2 text-center">
              <span className="tag">{servingRoleLabel(profile?.serving_role)}</span>
            </p>
            <p className="mt-2 text-center text-[10.5px] text-mu">
              {uploading ? "Uploading your photo…" : "Tap the camera to change your photo, or × to remove it."}
            </p>
          </div>

          <div className="glass p-5">
            <h2 className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em] text-mu">
              Your details
            </h2>
            {loading ?
            <p className="text-[12px] text-mu">Loading your details…</p> :

            <ProfileForm profile={profile} user={user} />
            }
          </div>
        </div>

        <div className="mt-5 space-y-3 lg:mt-0">
          <div className="glass p-4">
            <h2 className="mb-3 text-[10px] font-bold uppercase tracking-[0.18em] text-mu">
              Preferences
            </h2>

            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-[hsl(var(--foreground))]">Event reminders</p>
                <p className="text-[11px] text-mu">Keep my calendar reminders in the app.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!!settings.reminders}
                aria-label="Event reminders"
                data-on={!!settings.reminders}
                onClick={() => updateSettings({ reminders: !settings.reminders })}
                className="ph-toggle text-[hsl(var(--foreground))]" />
              
            </div>
          </div>

          <div className="glass p-4">
            <h2 className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-mu">
              Account
            </h2>
            <button type="button" onClick={sendPasswordReset} className="pill-btn mb-2 w-full">
              Send password reset email
            </button>
            <Link to="/giving-history" className="pill-btn mb-2 w-full no-underline">
              My giving history
            </Link>
            <button
              type="button"
              onClick={() => logout("/")}
              className="pill-btn w-full">
              
              <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>);

}