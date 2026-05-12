/**
 * Profile picture + gallery uploads backed by Supabase Storage (public `avatars` bucket) and `media` rows.
 */
import { useCallback, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { writeAuditLog } from "@/lib/auditLog";
import {
  galleryPhotoObjectPath,
  PERSON_IMAGE_ACCEPT,
  profilePhotoObjectPath,
  removeAvatarsObject,
  uploadToAvatarsBucket,
} from "@/lib/personMediaUpload";
import { supabase } from "@/lib/supabaseClient";
import type { MediaRow, PersonRow } from "@/types/database";

type PersonPhotosSectionProps = {
  mode: "create" | "edit";
  person: PersonRow | null;
  familyId: string;
  userId: string;
  canMutate: boolean;
  /** Remove gallery items (owner or per-person delete grant). */
  canRemoveGallery: boolean;
  onError: (message: string) => void;
};

export function PersonPhotosSection({
  mode,
  person,
  familyId,
  userId,
  canMutate,
  canRemoveGallery,
  onError,
}: PersonPhotosSectionProps) {
  const qc = useQueryClient();
  const [galleryBusy, setGalleryBusy] = useState(false);

  const galleryQuery = useQuery({
    queryKey: ["person_gallery_media", familyId, person?.id],
    enabled: Boolean(mode === "edit" && person?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("media")
        .select("*")
        .eq("family_id", familyId)
        .eq("owner_type", "person")
        .eq("owner_id", person!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MediaRow[];
    },
  });

  const invalidate = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ["family_data", familyId] });
    await qc.invalidateQueries({ queryKey: ["person_gallery_media", familyId, person?.id] });
  }, [qc, familyId, person?.id]);

  const onProfileFile = useCallback(
    async (file: File | undefined) => {
      if (!file || !person || !canMutate) return;
      try {
        const path = profilePhotoObjectPath(familyId, person.id, file);
        const url = await uploadToAvatarsBucket(path, file);
        const { error } = await supabase
          .from("persons")
          .update({ profile_photo_url: url, updated_by: userId })
          .eq("id", person.id);
        if (error) throw new Error(error.message);
        await writeAuditLog({
          familyId,
          actionType: "update",
          targetType: "person",
          targetId: person.id,
          afterJson: { profile_photo_url: url },
        });
        await invalidate();
      } catch (e) {
        onError(e instanceof Error ? e.message : "Upload failed");
      }
    },
    [person, canMutate, familyId, userId, onError, invalidate],
  );

  const onGalleryFiles = useCallback(
    async (list: FileList | null) => {
      if (!list?.length || !person || !canMutate) return;
      setGalleryBusy(true);
      try {
        for (const file of Array.from(list)) {
          const path = galleryPhotoObjectPath(familyId, person.id, file);
          const url = await uploadToAvatarsBucket(path, file);
          const { data: row, error: insErr } = await supabase
            .from("media")
            .insert({
              family_id: familyId,
              owner_type: "person",
              owner_id: person.id,
              file_url: url,
              media_type: file.type || "image/jpeg",
              uploaded_by: userId,
            })
            .select("id")
            .single();
          if (insErr) throw new Error(insErr.message);
          if (!row?.id) throw new Error("Media insert returned no id");
          const next = [...(person.gallery_media_ids ?? []), row.id];
          const { error: upErr } = await supabase
            .from("persons")
            .update({ gallery_media_ids: next, updated_by: userId })
            .eq("id", person.id);
          if (upErr) throw new Error(upErr.message);
          await writeAuditLog({
            familyId,
            actionType: "insert",
            targetType: "media",
            targetId: row.id,
            afterJson: { owner_type: "person", owner_id: person.id, file_url: url },
          });
        }
        await invalidate();
      } catch (e) {
        onError(e instanceof Error ? e.message : "Gallery upload failed");
      } finally {
        setGalleryBusy(false);
      }
    },
    [person, canMutate, familyId, userId, onError, invalidate],
  );

  const removeGalleryItem = useCallback(
    async (row: MediaRow) => {
      if (!person || !canRemoveGallery) return;
      try {
        await removeAvatarsObject(row.file_url);
        const { error: delM } = await supabase.from("media").delete().eq("id", row.id);
        if (delM) throw new Error(delM.message);
        const next = (person.gallery_media_ids ?? []).filter((id) => id !== row.id);
        const { error: upP } = await supabase
          .from("persons")
          .update({ gallery_media_ids: next, updated_by: userId })
          .eq("id", person.id);
        if (upP) throw new Error(upP.message);
        await writeAuditLog({
          familyId,
          actionType: "delete",
          targetType: "media",
          targetId: row.id,
        });
        await invalidate();
      } catch (e) {
        onError(e instanceof Error ? e.message : "Remove failed");
      }
    },
    [person, canRemoveGallery, familyId, userId, onError, invalidate],
  );

  if (mode === "create") {
    return (
      <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-0)] p-3 text-sm">
        <p className="font-medium text-[var(--color-text)]">Photos</p>
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          Save this person first. Then open their profile again to add a profile picture and gallery images from your
          device (stored in your Supabase project&apos;s public <code className="text-[var(--color-text)]">avatars</code>{" "}
          bucket — CDN URL from Storage).
        </p>
      </section>
    );
  }

  if (!person) return null;

  const items = galleryQuery.data ?? [];

  return (
    <section className="space-y-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-0)] p-3">
      <div>
        <p className="text-sm font-medium text-[var(--color-text)]">Profile photo</p>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          JPEG, PNG, or WebP (max 5 MB). Files upload to Supabase Storage and the public CDN URL is saved on this
          profile.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {person.profile_photo_url ? (
            <img
              src={person.profile_photo_url}
              alt=""
              className="h-16 w-16 rounded-full border border-[var(--color-border)] object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
              None
            </div>
          )}
          {canMutate ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[var(--color-text-muted)]">Replace from device</span>
              <Input
                type="file"
                accept={PERSON_IMAGE_ACCEPT}
                onChange={(e) => {
                  void onProfileFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          ) : null}
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-[var(--color-text)]">Gallery</p>
        <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
          Add multiple images from your computer. Each file is stored under{" "}
          <code className="text-[var(--color-text)]">{familyId}/…/gallery/</code> and linked here.
        </p>
        {canMutate ? (
          <label className="mt-2 flex flex-col gap-1 text-sm">
            <span className="text-[var(--color-text-muted)]">Add photos</span>
            <Input
              type="file"
              accept={PERSON_IMAGE_ACCEPT}
              multiple
              disabled={galleryBusy}
              onChange={(e) => {
                void onGalleryFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        ) : null}
        {galleryQuery.isError ? (
          <p className="mt-2 text-xs text-[var(--color-danger)]">{(galleryQuery.error as Error).message}</p>
        ) : null}
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {items.map((m) => (
            <li
              key={m.id}
              className="relative overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-1)]"
            >
              <img src={m.file_url} alt={m.alt_text ?? ""} className="aspect-square w-full object-cover" />
              {canRemoveGallery ? (
                <Button
                  type="button"
                  variant="destructive"
                  className="absolute right-1 top-1 !min-h-7 px-2 py-0 text-xs"
                  onClick={() => void removeGalleryItem(m)}
                >
                  Remove
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
        {items.length === 0 && !galleryQuery.isLoading ? (
          <p className="mt-2 text-xs text-[var(--color-text-muted)]">No gallery images yet.</p>
        ) : null}
      </div>
    </section>
  );
}
