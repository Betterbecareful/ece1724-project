"use client";

import { useState, useTransition, type FormEvent } from "react";
import { ActionLink, Button } from "@/components/ui/action";
import { Input } from "@/components/ui/input";
import type { MyProfile } from "@/features/portfolios/queries";
import { saveProfileAction } from "./actions";
import { sendImage } from "@/app/_components/image-upload";
import { cn } from "@/shared/classnames";
import styles from "./profile-editor.module.css";

type Upload = {
  key: string;
  name: string;
  file?: File;
  assetId?: string;
  progress: number;
  error?: string;
};

const splitTags = (value: string) =>
  value.split(",").map((item) => item.trim()).filter(Boolean);

/**
 * @param props - The contributor's saved profile, or null on the first visit.
 * @returns The profile form with link rows, image uploads with progress and retry, and save feedback.
 */
export function ProfileEditor({ initial }: { initial: MyProfile | null }) {
  const [displayName, setDisplayName] = useState(initial?.displayName ?? "");
  const [bio, setBio] = useState(initial?.bio ?? "");
  const [interests, setInterests] = useState(initial?.interests.join(", ") ?? "");
  const [platforms, setPlatforms] = useState(initial?.platforms.join(", ") ?? "");
  const [links, setLinks] = useState(initial?.links ?? []);
  const [uploads, setUploads] = useState<Upload[]>(
    initial?.assets.map((asset) => ({
      key: asset.assetId,
      name: "Portfolio image",
      assetId: asset.assetId,
      progress: 100,
    })) ?? [],
  );
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [status, setStatus] = useState("");
  const [profileId, setProfileId] = useState(initial?.profileId);
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const uploading = uploads.some((item) => !item.assetId && !item.error);

  function update(key: string, change: Partial<Upload>) {
    setUploads((items) => items.map((item) => (item.key === key ? { ...item, ...change } : item)));
  }

  async function upload(item: Upload) {
    if (!item.file) return;
    update(item.key, { error: undefined, progress: 0 });
    try {
      const assetId = await sendImage(item.file, { context: "profile" }, (progress) => update(item.key, { progress }));
      update(item.key, { assetId, progress: 100 });
    } catch (error) {
      update(item.key, { error: (error as Error).message });
    }
  }

  function addFiles(files: FileList | null) {
    const added = Array.from(files ?? []).map((file) => ({
      key: crypto.randomUUID(),
      name: file.name,
      file,
      progress: 0,
    }));
    setUploads((items) => [...items, ...added]);
    added.forEach(upload);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("");
    startTransition(async () => {
      const result = await saveProfileAction({
        displayName,
        bio,
        interests: splitTags(interests),
        platforms: splitTags(platforms),
        links: links.filter((link) => link.url.trim() || link.label.trim()),
        assetIds: uploads.flatMap((item) => (item.assetId ? [item.assetId] : [])),
      });
      if (result.ok) {
        setErrors({});
        setProfileId(result.data.profileId);
        setStatus("Profile saved.");
      } else {
        setErrors(result.fieldErrors ?? {});
        setStatus(
          result.code === "UNAUTHENTICATED"
            ? "Your session ended. Sign in again, then save."
            : "Your profile was not saved. Check the highlighted fields.",
        );
      }
    });
  }

  const fieldError = (name: string) =>
    errors[name]?.length ? (
      <span id={`${name}-error`} className={styles.error}>
        {errors[name][0]}
      </span>
    ) : null;

  return (
    <form className={`panel form-column ${styles.editor}`} onSubmit={submit} aria-busy={pending}>
      <label>
        Display name
        <Input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
          maxLength={80}
          aria-invalid={Boolean(errors.displayName)}
          aria-describedby={errors.displayName ? "displayName-error" : undefined}
        />
        {fieldError("displayName")}
      </label>
      <label>
        Bio
        <textarea
          className={styles.textarea}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={1000}
          rows={4}
        />
      </label>
      <label>
        Platforms (comma separated)
        <Input
          value={platforms}
          onChange={(e) => setPlatforms(e.target.value)}
          placeholder="iOS, Web, Android"
          aria-invalid={Boolean(errors.platforms)}
        />
        {fieldError("platforms")}
      </label>
      <label>
        Interests (comma separated)
        <Input
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
          placeholder="Productivity, Design"
          aria-invalid={Boolean(errors.interests)}
        />
        {fieldError("interests")}
      </label>

      <fieldset className={styles.group}>
        <legend>Portfolio links</legend>
        {links.map((link, index) => (
          <div className={styles.linkRow} key={index}>
            <label>
              Label
              <Input
                value={link.label}
                onChange={(e) =>
                  setLinks(links.map((l, i) => (i === index ? { ...l, label: e.target.value } : l)))
                }
              />
            </label>
            <label>
              URL
              <Input
                type="url"
                value={link.url}
                placeholder="https://"
                onChange={(e) =>
                  setLinks(links.map((l, i) => (i === index ? { ...l, url: e.target.value } : l)))
                }
              />
            </label>
            <Button variant="quiet" onClick={() => setLinks(links.filter((_, i) => i !== index))}>
              Remove
            </Button>
          </div>
        ))}
        {fieldError("links")}
        {links.length < 10 && (
          <Button variant="outline" onClick={() => setLinks([...links, { label: "", url: "" }])}>
            Add link
          </Button>
        )}
      </fieldset>

      <fieldset className={styles.group}>
        <legend>Portfolio images</legend>
        <p className={styles.hint}>JPEG, PNG, WebP, GIF, or AVIF up to 5 MB each.</p>
        <ul className={styles.images}>
          {uploads.map((item) => (
            <li key={item.key} className={styles.image}>
              {item.assetId ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/assets/${item.assetId}?variant=thumbnail`} alt={item.name} />
              ) : (
                <span className={styles.placeholder}>{item.name}</span>
              )}
              {!item.assetId && !item.error && (
                <progress max={100} value={item.progress} aria-label={`Uploading ${item.name}`} />
              )}
              {item.error && (
                <span role="alert" className={styles.error}>
                  {item.error}
                </span>
              )}
              <div className={styles.imageActions}>
                {item.error && item.file && (
                  <Button variant="outline" onClick={() => upload(item)}>
                    Retry
                  </Button>
                )}
                <Button
                  variant="quiet"
                  onClick={() => setUploads(uploads.filter((u) => u.key !== item.key))}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {fieldError("assetIds")}
        <label
          className={cn(
            "grid min-h-[44px] cursor-pointer justify-items-center rounded-[var(--control-radius)] border border-dashed px-4 py-3 text-center text-[var(--brand)] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] has-[:focus-visible]:outline",
            dragging
              ? "border-[var(--brand)] bg-[var(--brand-tint)]"
              : "border-[var(--control-line)] bg-[var(--paper)] hover:bg-[var(--brand-tint)]",
          )}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            addFiles(event.dataTransfer.files);
          }}
        >
          <span className="font-semibold">
            {uploads.length ? "Add more images" : "Add images"}
          </span>
          <span className="font-normal text-muted-foreground">
            or drop them here
          </span>
          <input
            type="file"
            className="sr-only"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            multiple
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      </fieldset>

      <p role="status" className={styles.status}>
        {status}
      </p>
      <div className={styles.actions}>
        <Button type="submit" disabled={pending || uploading}>
          {pending ? "Saving…" : uploading ? "Waiting for uploads…" : "Save profile"}
        </Button>
        {profileId && (
          <ActionLink variant="inline" href={`/contributors/${profileId}`}>
            View public profile
          </ActionLink>
        )}
      </div>
    </form>
  );
}
