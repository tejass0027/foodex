import { randomUUID } from "node:crypto";
import { requireApiRole } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { getServerSupabase } from "@/lib/supabase/server";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;

/** Upload a food photo to Supabase Storage and return its public link. */
export async function POST(request: Request) {
  const denied = await requireApiRole("admin");
  if (denied) return denied;
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return jsonError("No photo received.");
  const ext = TYPES[file.type];
  if (!ext) return jsonError("Use a JPG, PNG or WebP photo.");
  if (file.size > MAX_BYTES) return jsonError("Photo is too big (max 5 MB).");

  const supabase = getServerSupabase();
  const path = `${randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("food-images")
    .upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type, cacheControl: "31536000" });
  if (error) {
    console.error("upload failed", error);
    return jsonError("Upload failed. Did you run supabase/setup.sql?", 500);
  }
  const { data } = supabase.storage.from("food-images").getPublicUrl(path);
  return Response.json({ url: data.publicUrl });
}
