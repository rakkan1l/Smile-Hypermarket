"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { publishChanges } from "@/app/admin/actions";
import { Card, ListField, SelectField, TextArea, TextField } from "./Fields";
import { GalleryField, ImageField } from "./ImageField";
import { SaveBar, type SaveState } from "./SaveBar";

export type Outlet = {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  format: "Hypermarket" | "Xpress";
  country: "India" | "UAE";
  city: string;
  area: string;
  address: string;
  intro: string;
  phone: string;
  whatsapp: string;
  opening_hours: string;
  image: string;
  gallery: string[];
  map_url: string;
  latitude: number | null;
  longitude: number | null;
  status: "open" | "coming-soon";
  departments: string[];
};

export type OutletDraft = Omit<Outlet, "id"> & { id?: string };

export const emptyOutlet: OutletDraft = {
  slug: "", name: "", short_name: "", format: "Hypermarket", country: "India",
  city: "", area: "", address: "", intro: "", phone: "", whatsapp: "",
  opening_hours: "", image: "", gallery: [], map_url: "",
  latitude: null, longitude: null, status: "open", departments: [],
};

const digits = (s: string) => s.replace(/\D/g, "");

/** URL-safe slug from the outlet name. */
const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60);

export function OutletEditor({ initial, isNew = false }: { initial: OutletDraft; isNew?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);

  const set = <K extends keyof Outlet>(key: K, value: Outlet[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    if (state !== "idle") setState("idle");
  };

  async function save() {
    if (isNew && (!form.name.trim() || !form.city.trim())) {
      setState("error");
      setError("Please fill in the outlet name and the city.");
      return;
    }

    setState("saving");
    setError("");

    const supabase = createClient();
    const { id, ...fields } = form;
    // The web address is made once, from the name, and never changes
    // afterwards so links already shared keep working.
    const slug = fields.slug || slugify(fields.name);
    if (!slug) { setState("error"); setError("Please give the outlet a name."); return; }
    const payload = {
      ...fields,
      slug,
      short_name: fields.short_name.trim() || fields.name.trim(),
      whatsapp: digits(fields.whatsapp),
    };

    let error;
    if (isNew) {
      // New outlets go to the end of the list.
      const { data: last } = await supabase
        .from("outlets").select("sort_order").order("sort_order", { ascending: false }).limit(1);
      ({ error } = await supabase
        .from("outlets")
        .insert({ ...payload, sort_order: (last?.[0]?.sort_order ?? 0) + 1 }));
    } else {
      ({ error } = await supabase.from("outlets").update(payload).eq("id", id!));
    }

    if (error) {
      setState("error");
      setError(
        error.code === "23505"
          ? "An outlet with that name already exists. Try a slightly different name."
          : error.message,
      );
      return;
    }

    const published = await publishChanges(["/outlets", `/outlets/${slug}`, "/contact"]);
    if (!published.ok) {
      // The data saved, but the website is still showing the old
      // version. Say so rather than reporting a clean success.
      setState("error");
      setError(`Saved, but the website did not refresh: ${published.error}`);
      setDirty(false);
      return;
    }
    setState("saved");
    setDirty(false);
    if (isNew) router.push("/admin/outlets");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/outlets" className="inline-flex items-center gap-2 font-ui text-sm text-ink-soft hover:text-ink">
          <ArrowLeft aria-hidden className="size-4" /> All outlets
        </Link>
        {!isNew && (
          <Link
            href={`/outlets/${form.slug}`} target="_blank"
            className="inline-flex items-center gap-2 font-ui text-sm text-ink-soft hover:text-ink"
          >
            View on website <ExternalLink aria-hidden className="size-3.5" />
          </Link>
        )}
      </div>

      <Card title="Photos" description="The main photo heads the outlet page; the gallery feeds the slider beneath it.">
        <ImageField
          label="Main photo"
          hint="Usually the storefront"
          value={form.image}
          folder={`outlets/${form.slug || "new"}`}
          onChange={(url) => set("image", url)}
        />
        <div className="mt-8">
          <GalleryField
            value={form.gallery}
            folder={`outlets/${form.slug || "new"}`}
            onChange={(v) => set("gallery", v)}
          />
        </div>
      </Card>

      <Card title="Contact" description="Shown on the outlet page and behind its Call and WhatsApp buttons.">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Phone" placeholder="+91 90742 89657"
            value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          <TextField label="WhatsApp" hint="Include country code" placeholder="+91 90742 89657"
            value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} />
          <TextField label="Address" className="sm:col-span-2"
            value={form.address} onChange={(e) => set("address", e.target.value)} />
          <TextField label="Opening hours" className="sm:col-span-2"
            hint="Leave empty to hide"
            value={form.opening_hours} onChange={(e) => set("opening_hours", e.target.value)} />
          <TextArea label="Introduction" className="sm:col-span-2" rows={3}
            hint="The short paragraph at the top of the outlet page"
            value={form.intro} onChange={(e) => set("intro", e.target.value)} />
        </div>
      </Card>

      <Card title="Details">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label="Name" value={form.name} onChange={(e) => set("name", e.target.value)} />
          <TextField label="Short name" hint="Used in lists"
            value={form.short_name} onChange={(e) => set("short_name", e.target.value)} />
          <TextField label="City" value={form.city} onChange={(e) => set("city", e.target.value)} />
          <TextField label="Area" value={form.area} onChange={(e) => set("area", e.target.value)} />
          <SelectField label="Country" value={form.country}
            onChange={(e) => set("country", e.target.value as Outlet["country"])}>
            <option value="India">India</option>
            <option value="UAE">UAE</option>
          </SelectField>
          <SelectField label="Format" value={form.format}
            onChange={(e) => set("format", e.target.value as Outlet["format"])}>
            <option value="Hypermarket">Hypermarket</option>
            <option value="Xpress">Xpress</option>
          </SelectField>
          <SelectField label="Status" value={form.status}
            onChange={(e) => set("status", e.target.value as Outlet["status"])}>
            <option value="open">Open</option>
            <option value="coming-soon">Coming soon</option>
          </SelectField>
          <TextField label="Google Maps link" className="sm:col-span-2"
            value={form.map_url} onChange={(e) => set("map_url", e.target.value)} />
        </div>
      </Card>

      <Card title="Departments" description="Listed on the outlet page.">
        <ListField label="Departments" value={form.departments}
          onChange={(v) => set("departments", v)} rows={9} />
      </Card>

      <SaveBar state={state} error={error} dirty={dirty} onSave={save} />
    </div>
  );
}
