import {useNavigate} from "react-router-dom";
import Logo from "@/components/brand/Logo";
import ProfileForm from "@/components/member/ProfileForm";
import { useAuth } from "@/lib/AuthContext";
import { useMemberProfile } from "@/lib/memberProfile";

export default OnboardingPage;

function OnboardingPage() {
  const { user } = useAuth();
  const { profile, loading } = useMemberProfile();
  const navigate = useNavigate();

  return (
    <div className="mx-auto w-full max-w-[580px]">
      <div className="mb-7 border-b border-[var(--line)] pb-6">
        <Logo size={48} />
        <p className="mt-6 text-[9px] font-semibold uppercase tracking-[0.3em] text-[var(--brand)]">
          Welcome to the family
        </p>
        <h1 className="h-display mt-2 text-[32px] leading-[1.02] tracking-[-0.03em] text-ink">
          Tell us about you
        </h1>
        <p className="mt-2.5 max-w-[48ch] text-[12.5px] leading-relaxed text-mu">
          A few details keep the church directory accurate and let the office reach you. You can
          change any of this later on your profile.
        </p>
      </div>

      <div className="glass p-5">
        {loading ? (
          <p className="text-[12px] text-mu">Loading your details…</p>
        ) : (
          <ProfileForm
            profile={profile}
            user={user}
            submitLabel="Finish setup"
            onSaved={() => navigate("/home", { replace: true })}
          />
        )}
      </div>

      <p className="mt-5 text-center text-[10.5px] text-mu">
        Step 1 of 1 · This takes about a minute
      </p>
    </div>
  );
}