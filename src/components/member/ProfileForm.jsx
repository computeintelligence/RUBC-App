import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import FormField from "@/components/member/FormField";
import { saveMyProfile } from "@/lib/appData";
import { PROVINCES, SERVING_ROLE_OPTIONS } from "@/lib/memberProfile";

// The member's own details: name, contact, address and serving role.
// Mount it only once the profile query has resolved — the initial values seed the form.
export default function ProfileForm({ profile, user, onSaved, submitLabel = "Save profile" }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const storedName = (profile?.full_name || user?.full_name || "").trim();
  const [form, setForm] = useState({
    first_name: profile?.first_name || storedName.split(" ")[0] || "",
    last_name: profile?.last_name || storedName.split(" ").slice(1).join(" ") || "",
    phone: profile?.phone || "",
    address_line1: profile?.address_line1 || "",
    address_line2: profile?.address_line2 || "",
    city: profile?.city || "",
    province: profile?.province || "",
    postal_code: profile?.postal_code || "",
    serving_role: profile?.serving_role || "member",
  });

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim()) {
      toast("Add your name and surname.");
      return;
    }
    setBusy(true);
    try {
      await saveMyProfile(form);
      await queryClient.invalidateQueries({ queryKey: ["member-profile"] });
      toast("Profile saved");
      onSaved?.();
    } catch {
      toast("Couldn’t save your profile.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4 text-left">
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Name">
          <input
            className="ph-input"
            value={form.first_name}
            onChange={set("first_name")}
            placeholder="First name"
            autoComplete="given-name"
          />
        </FormField>
        <FormField label="Surname">
          <input
            className="ph-input"
            value={form.last_name}
            onChange={set("last_name")}
            placeholder="Surname"
            autoComplete="family-name"
          />
        </FormField>
        <FormField label="Phone number">
          <input
            className="ph-input"
            type="tel"
            value={form.phone}
            onChange={set("phone")}
            placeholder="082 000 0000"
            autoComplete="tel"
          />
        </FormField>
        <FormField label="Email address" hint="Your sign-in email — ask the office to change it.">
          <input className="ph-input opacity-70" value={user?.email || ""} readOnly />
        </FormField>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Street address" className="sm:col-span-2">
          <input
            className="ph-input"
            value={form.address_line1}
            onChange={set("address_line1")}
            placeholder="12 Church Street"
            autoComplete="address-line1"
          />
        </FormField>
        <FormField label="Suburb / unit">
          <input
            className="ph-input"
            value={form.address_line2}
            onChange={set("address_line2")}
            placeholder="Unit 4, Rosebank"
            autoComplete="address-line2"
          />
        </FormField>
        <FormField label="City">
          <input
            className="ph-input"
            value={form.city}
            onChange={set("city")}
            placeholder="Johannesburg"
            autoComplete="address-level2"
          />
        </FormField>
        <FormField label="Province">
          <select className="ph-input" value={form.province} onChange={set("province")}>
            <option value="">Choose a province</option>
            {PROVINCES.map((province) => (
              <option key={province} value={province}>
                {province}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Postal code">
          <input
            className="ph-input"
            value={form.postal_code}
            onChange={set("postal_code")}
            placeholder="2196"
            autoComplete="postal-code"
          />
        </FormField>
      </div>

      <FormField label="Serving role (optional)" hint="Where you serve, or where you would like to.">
        <select className="ph-input" value={form.serving_role} onChange={set("serving_role")}>
          {SERVING_ROLE_OPTIONS.map((role) => (
            <option key={role.value} value={role.value}>
              {role.label}
            </option>
          ))}
        </select>
      </FormField>

      <button type="submit" disabled={busy} className="btn-primary">
        <span className="inline-flex items-center justify-center gap-2">
          <Save className="h-4 w-4" aria-hidden="true" />
          {busy ? "Saving…" : submitLabel}
        </span>
      </button>
    </form>
  );
}