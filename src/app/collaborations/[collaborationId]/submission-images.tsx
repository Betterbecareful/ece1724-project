"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/action";
import { sendImage } from "@/app/_components/image-upload";
import { cn } from "@/shared/classnames";

const accepted = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

type Upload = { key: string; file: File; assetId?: string; progress: number; error?: string };

/**
 * Image picker for a submission. Uploads each file to this collaboration as soon as it is chosen,
 * then contributes the ready IDs to the surrounding form as hidden `assetIds` fields.
 * @param props - The collaboration to upload into, and a callback reporting whether uploads are still running.
 * @returns Thumbnails with progress, retry, and remove controls.
 */
export function SubmissionImages({
  collaborationId,
  onBusyChange,
}: {
  collaborationId: string;
  onBusyChange: (busy: boolean) => void;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const busy = uploads.some((item) => !item.assetId && !item.error);
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);

  const update = (key: string, change: Partial<Upload>) =>
    setUploads((items) => items.map((item) => (item.key === key ? { ...item, ...change } : item)));

  async function upload(item: Upload) {
    update(item.key, { error: undefined, progress: 0 });
    try {
      const assetId = await sendImage(
        item.file,
        { context: "collaboration", collaborationId },
        (progress) => update(item.key, { progress }),
      );
      update(item.key, { assetId, progress: 100 });
    } catch (error) {
      update(item.key, { error: (error as Error).message });
    }
  }

  function add(files: FileList | null) {
    // Dropped files skip the picker's accept filter; the server rejects anything that is not an image.
    const added = Array.from(files ?? [])
      .slice(0, 10 - uploads.length)
      .map((file) => ({ key: crypto.randomUUID(), file, progress: 0 }));
    setUploads((items) => [...items, ...added]);
    added.forEach(upload);
  }

  return (
    <fieldset className="grid gap-2.5">
      <legend className="font-semibold">Screenshots or images (optional)</legend>
      {uploads.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2.5">
          {uploads.map((item) => (
            <li
              key={item.key}
              className="grid content-start gap-1.5 rounded-[var(--control-radius)] border border-[var(--line)] p-2"
            >
              {item.assetId ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/assets/${item.assetId}?variant=thumbnail`}
                    alt={item.file.name}
                    className="aspect-[4/3] w-full rounded-md bg-[var(--paper)] object-cover"
                  />
                  <input type="hidden" name="assetIds" value={item.assetId} />
                </>
              ) : (
                <span className="grid aspect-[4/3] place-items-center rounded-md bg-[var(--paper)] p-2 text-[0.8rem] text-muted-foreground [overflow-wrap:anywhere]">
                  {item.file.name}
                </span>
              )}
              {!item.assetId && !item.error && (
                <progress className="w-full" max={100} value={item.progress} aria-label={`Uploading ${item.file.name}`} />
              )}
              {item.error && (
                <span role="alert" className="text-[0.85rem] text-[var(--error)]">
                  {item.error}
                </span>
              )}
              <div className="flex flex-wrap gap-1.5">
                {item.error && (
                  <Button variant="outline" onClick={() => upload(item)}>
                    Retry
                  </Button>
                )}
                <Button
                  variant="quiet"
                  onClick={() => setUploads((items) => items.filter((u) => u.key !== item.key))}
                >
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {uploads.length < 10 && (
        <label
          className={cn(
            "min-h-[44px] cursor-pointer justify-items-center rounded-[var(--control-radius)] border border-dashed px-4 py-3 text-center text-[var(--brand)] transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] has-[:focus-visible]:outline",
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
            add(event.dataTransfer.files);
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
            accept={accepted.join(",")}
            multiple
            onChange={(e) => {
              add(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      )}
      <p className="text-[0.84rem] text-muted-foreground">Up to 10 images, 5 MB each.</p>
    </fieldset>
  );
}
