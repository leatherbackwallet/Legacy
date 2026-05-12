/**
 * Supabase Storage bucket `avatars` (public CDN URLs) for profile and gallery images.
 * Object keys must start with `family_id/` so storage RLS passes (see storage_avatars migration).
 */
import { supabase } from "@/lib/supabaseClient";

const AVATARS_BUCKET = "avatars";

export const PERSON_IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

export function sanitizeFileNameSegment(name: string): string {
  const base = name.replace(/[/\\]/g, "-").replace(/[^\w.\-()+ ]/g, "").trim();
  return base.length > 0 ? base.slice(0, 120) : "image";
}

/** Resolves storage object path inside `avatars` from a `getPublicUrl` URL. */
export function storagePathFromAvatarsPublicUrl(publicUrl: string): string | null {
  const m = /\/storage\/v1\/object\/public\/avatars\/(.+)$/.exec(publicUrl);
  if (!m?.[1]) return null;
  return decodeURIComponent(m[1].replace(/\/$/, ""));
}

export function profilePhotoObjectPath(familyId: string, personId: string, file: File): string {
  return `${familyId}/${personId}/${crypto.randomUUID()}-${sanitizeFileNameSegment(file.name)}`;
}

export function galleryPhotoObjectPath(familyId: string, personId: string, file: File): string {
  return `${familyId}/${personId}/gallery/${crypto.randomUUID()}-${sanitizeFileNameSegment(file.name)}`;
}

export async function uploadToAvatarsBucket(path: string, file: File): Promise<string> {
  const { error: upErr } = await supabase.storage.from(AVATARS_BUCKET).upload(path, file, {
    upsert: false,
    contentType: file.type || "application/octet-stream",
  });
  if (upErr) throw new Error(upErr.message);
  const { data } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

export async function removeAvatarsObject(publicUrl: string): Promise<void> {
  const path = storagePathFromAvatarsPublicUrl(publicUrl);
  if (!path) return;
  const { error } = await supabase.storage.from(AVATARS_BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}
