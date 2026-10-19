"use client";

import { useRef, useState, type FormEvent } from "react";
import { FoodImage } from "@/components/FoodImage";
import { Modal } from "@/components/Modal";
import { Button, Field, Toggle, inputClass } from "./ui";
import { api } from "@/lib/client-api";
import { photoToDataUrl } from "@/lib/image";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { MenuItem } from "@/lib/types";
import type { Run } from "./AdminApp";

type Props = {
  item: MenuItem | "new" | null;
  items: MenuItem[];
  onClose: () => void;
  run: Run;
};

const roundTo5 = (n: number) => Math.max(0, Math.round(n / 5) * 5);

/** Add / edit dialog for one dish. */
export function ItemForm({ item, items, onClose, run }: Props) {
  return (
    <Modal open={item !== null} onClose={onClose} className="max-w-2xl">
      {item !== null && <FormBody key={item === "new" ? "new" : item.id} item={item} items={items} onClose={onClose} run={run} />}
    </Modal>
  );
}

function FormBody({ item, items, onClose, run }: Props & { item: MenuItem | "new" }) {
  const isNew = item === "new";
  const lighterScreen: 1 | 2 =
    items.filter((i) => i.tv_screen === 1).length <= items.filter((i) => i.tv_screen === 2).length ? 1 : 2;

  const [name, setName] = useState(isNew ? "" : item.name);
  const [category, setCategory] = useState(isNew ? "" : item.category);
  const [imageUrl, setImageUrl] = useState(isNew ? "" : (item.image_url ?? ""));
  const [base, setBase] = useState(isNew ? "" : String(item.base_price));
  const [min, setMin] = useState(isNew ? "" : String(item.min_price));
  const [max, setMax] = useState(isNew ? "" : String(item.max_price));
  const [screen, setScreen] = useState<1 | 2>(isNew ? lighterScreen : item.tv_screen);
  const [active, setActive] = useState(isNew ? true : item.is_active);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const categories = [...new Set(items.map((i) => i.category))];

  // Typing a usual price for a new dish suggests a sensible range.
  function onBaseChange(value: string) {
    setBase(value);
    const b = Number(value);
    if (isNew && b > 0) {
      setMin(String(roundTo5(b * 0.75)));
      setMax(String(roundTo5(b * 1.5)));
    }
  }

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      if (isSupabaseConfigured) {
        const form = new FormData();
        form.append("file", file);
        setImageUrl((await api<{ url: string }>("/api/admin/upload", { form })).url);
      } else {
        // Preview mode: keep a small copy of the photo in this browser.
        setImageUrl(await photoToDataUrl(file));
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    const prices = [Number(base), Number(min), Number(max)];
    if (!name.trim() || !category.trim()) return setError("Please enter a name and category.");
    if (prices.some((p) => !Number.isFinite(p) || p < 0) || base === "" || min === "" || max === "") {
      return setError("Please enter all three prices.");
    }
    if (!(prices[1] <= prices[0] && prices[0] <= prices[2])) return setError("Prices must follow: lowest ≤ usual ≤ highest.");
    setError(null);
    setSaving(true);
    const body = {
      name,
      category,
      image_url: imageUrl || null,
      base_price: prices[0],
      min_price: prices[1],
      max_price: prices[2],
      tv_screen: screen,
      is_active: active,
    };
    const ok = isNew
      ? await run("/api/admin/items", { body }, `${name} added`)
      : await run(`/api/admin/items/${item.id}`, { method: "PATCH", body }, `${name} saved`);
    setSaving(false);
    if (ok) onClose();
  }

  return (
    <form onSubmit={save} className="p-6 sm:p-8">
      <h2 className="font-display text-2xl font-bold">{isNew ? "Add a dish" : `Edit ${item.name}`}</h2>

      <div className="mt-6 grid gap-6 sm:grid-cols-[11rem_1fr]">
        <div className="space-y-2">
          <FoodImage src={imageUrl || null} name={name || "?"} className="aspect-square w-full rounded-2xl text-2xl" />
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = ""; // lets the same photo be picked again
              if (file) upload(file);
            }}
          />
          <Button type="button" className="w-full" onClick={() => fileInput.current?.click()} disabled={uploading}>
            {uploading ? "Uploading…" : imageUrl ? "Change photo" : "Upload photo"}
          </Button>
          {imageUrl && (
            <button type="button" onClick={() => setImageUrl("")} className="w-full text-xs font-semibold text-muted hover:text-up">
              Remove photo
            </button>
          )}
        </div>

        <div className="space-y-4">
          <Field label="Name">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus />
          </Field>
          <Field label="Category" hint="Pick an existing one or type a new one.">
            <input className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)} list="categories" maxLength={40} />
            <datalist id="categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Photo link" hint="Or upload a photo on the left.">
            <input
              className={inputClass}
              value={imageUrl.startsWith("data:") ? "" : imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder={imageUrl.startsWith("data:") ? "Photo uploaded ✓ (or paste a link to replace it)" : "https://…"}
            />
          </Field>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Field label="Usual price (₹)" hint="Starting price">
          <input className={inputClass} type="number" min={0} step={1} inputMode="decimal" value={base} onChange={(e) => onBaseChange(e.target.value)} />
        </Field>
        <Field label="Lowest (₹)" hint="Never drops below">
          <input className={inputClass} type="number" min={0} step={1} inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} />
        </Field>
        <Field label="Highest (₹)" hint="Never rises above">
          <input className={inputClass} type="number" min={0} step={1} inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} />
        </Field>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-6">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">Show on</span>
          <div className="mt-1.5 flex rounded-xl border border-line-strong p-1">
            {([1, 2] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScreen(s)}
                className={`h-9 rounded-lg px-4 text-sm font-semibold transition ${screen === s ? "bg-text text-ink" : "text-muted hover:text-text"}`}
              >
                TV {s}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-3">
          <Toggle on={active} onChange={setActive} />
          <span className="text-sm font-semibold">On sale</span>
        </label>
      </div>

      {error && <p className="mt-5 rounded-xl bg-up/10 px-4 py-3 text-sm font-medium text-up">{error}</p>}

      <div className="mt-8 flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={saving || uploading} className="min-w-32">
          {saving ? "Saving…" : isNew ? "Add dish" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
