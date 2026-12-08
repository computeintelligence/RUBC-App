import { useEffect, useState } from "react";
import { Check, GalleryVerticalEnd } from "lucide-react";
import { toast } from "sonner";
import PageTitle from "@/components/shell/PageTitle";
import EmptyState from "@/components/shell/EmptyState";
import { supabase } from "@/lib/supabase";

export default AdminHero;

const KINDS = [
  {
    kind: "verse",
    label: "Daily verse",
    hint: "Leave the verse and reference blank to keep showing the rotating verse of the day.",
    fields: ["eyebrow", "verse", "reference", "image_url"],
  },
  {
    kind: "events",
    label: "Events",
    hint: "The weekly and upcoming gatherings come from the events calendar automatically — this slide adds the words around them.",
    fields: ["eyebrow", "title", "body", "image_url"],
  },
  {
    kind: "theme_year",
    label: "Theme of the year",
    hint: "The theme the church is walking through this year, with the scripture behind it.",
    fields: ["eyebrow", "title", "body", "reference", "image_url"],
  },
  {
    kind: "theme_month",
    label: "Theme of the month",
    hint: "The theme for this month, with the scripture behind it.",
    fields: ["eyebrow", "title", "body", "reference", "image_url"],
  },
];

const BLANK = {
  eyebrow: "",
  title: "",
  body: "",
  reference: "",
  image_url: "",
  active: true,
};

function AdminHero() {
  const [form, setForm] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError(null);
    const { data, error: loadError } = await supabase.from("hero_slides").select("*");
    if (loadError) {
      setError(loadError.message);
      setState("error");
      return;
    }
    const next = {};
    for (const { kind } of KINDS) {
      const row = (data || []).find((item) => item.kind === kind);
      next[kind] = {
        id: row?.id || null,
        kind,
        eyebrow: row?.eyebrow || "",
        title: row?.title || "",
        body: row?.body || "",
        reference: row?.reference || "",
        image_url: row?.image_url || "",
        active: row?.active !== false,
      };
    }
    setForm(next);
    setState("ready");
  };

  useEffect(() => {
    load();
  }, []);

  const setField = (kind, key, value) =>
    setForm((current) => ({ ...current, [kind]: { ...current[kind], [key]: value } }));

  const save = async () => {
    setBusy(true);
    try {
      for (const row of Object.values(form)) {
        const payload = {
          kind: row.kind,
          eyebrow: row.eyebrow.trim() || null,
          title: row.title.trim() || null,
          body: row.body.trim() || null,
          reference: row.reference.trim() || null,
          image_url: row.image_url.trim() || null,
          active: row.active,
          updated_at: new Date().toISOString(),
        };
        const { error: saveError } = row.id
          ? await supabase.from("hero_slides").update(payload).eq("id", row.id)
          : await supabase.from("hero_slides").insert(payload);
        if (saveError) throw saveError;
      }
      toast("Home hero saved");
      await load();
    } catch (err) {
      toast(err?.message || "Couldn’t save the hero slides.");
    } finally {
      setBusy(false);
    }
  };

  if (state === "error") {
    return (
      <EmptyState
        icon={GalleryVerticalEnd}
        title="The hero slides didn’t load"
        hint={error}
        action={
          <button type="button" className="pill-btn mt-2" onClick={load}>
            Try again
          </button>
        }
      />
    );
  }

  const field = (kind, key, label, { textarea = false, placeholder = "" } = {}) => (
    <label className="block" htmlFor={`${kind}-${key}`}>
      <span className="mb-1.5 block text-[9.5px] font-semibold uppercase tracking-[0.16em] text-mu">
        {label}
      </span>
      {textarea ? (
        <textarea
          id={`${kind}-${key}`}
          value={form[kind][key]}
          onChange={(event) => setField(kind, key, event.target.value)}
          rows={3}
          placeholder={placeholder}
          className="ph-input w-full resize-y py-2.5 text-[12.5px] leading-relaxed"
        />
      ) : (
        <input
          id={`${kind}-${key}`}
          value={form[kind][key]}
          onChange={(event) => setField(kind, key, event.target.value)}
          placeholder={placeholder}
          className="ph-input w-full py-2.5 text-[12.5px]"
        />
      )}
    </label>
  );

  return (
    <div>
      <PageTitle
        eyebrow="Members portal"
        title="Home hero"
        subtitle="The slides that rotate at the top of the member home screen."
        actions={
          <button
            type="button"
            onClick={save}
            disabled={state !== "ready" || busy}
            className="pill-btn disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {busy ? "Saving…" : "Save changes"}
          </button>
        }
      />

      {state === "loading" || !form ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[280px] animate-pulse rounded-[16px] bg-[rgba(25,21,16,0.05)]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {KINDS.map(({ kind, label, hint, fields }) => (
            <section key={kind} className="glass p-5">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-serifd text-[17px] leading-tight text-ink">{label}</h2>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-mu">{hint}</p>
                </div>
                <label className="flex flex-none cursor-pointer items-center gap-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-mu">
                  <input
                    type="checkbox"
                    checked={form[kind].active}
                    onChange={(event) => setField(kind, "active", event.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--brand)]"
                  />
                  Show
                </label>
              </div>

              <div className="space-y-3">
                {fields.includes("eyebrow")
                  ? field(kind, "eyebrow", "Label", { placeholder: "Verse of the day" })
                  : null}
                {fields.includes("verse")
                  ? field(kind, "title", "Verse text", {
                      textarea: true,
                      placeholder: "Leave blank for the rotating verse of the day",
                    })
                  : null}
                {fields.includes("title")
                  ? field(kind, "title", "Headline", { placeholder: label })
                  : null}
                {fields.includes("body")
                  ? field(kind, "body", "Words", {
                      textarea: true,
                      placeholder: "A short line shown under the headline",
                    })
                  : null}
                {fields.includes("reference")
                  ? field(kind, "reference", "Scripture reference", {
                      placeholder: kind === "verse" ? "e.g. Proverbs 16:3" : "e.g. Colossians 2:6-7",
                    })
                  : null}
                {fields.includes("image_url")
                  ? field(kind, "image_url", "Background image URL", {
                      placeholder: "Optional — a quiet photograph works best",
                    })
                  : null}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
