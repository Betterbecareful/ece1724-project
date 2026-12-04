export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const uploadErrors: Record<number, string> = {
  400: "This file is not a supported image.",
  401: "Your session ended. Sign in again.",
  404: "This workspace is no longer available to you.",
  409: "Images can only be added while a version is due.",
  413: "Images must be 5 MB or smaller.",
  503: "Upload failed. Try again.",
};

/**
 * Upload one image to POST /api/assets with progress reporting.
 * @param file - The selected file.
 * @param context - Form fields naming the destination: profile, or a collaboration ID.
 * @param onProgress - Called with 0–100 as bytes are sent.
 * @returns The ready asset ID.
 * @throws Error with a user-facing message when the server rejects the upload or the network fails.
 */
export function sendImage(
  file: File,
  context: { context: "profile" } | { context: "collaboration"; collaborationId: string },
  onProgress: (percent: number) => void,
) {
  return new Promise<string>((resolve, reject) => {
    if (file.size > MAX_IMAGE_BYTES) return reject(new Error(uploadErrors[413]));
    const form = new FormData();
    form.append("file", file);
    for (const [name, value] of Object.entries(context)) form.append(name, value);
    const request = new XMLHttpRequest();
    request.open("POST", "/api/assets");
    request.upload.onprogress = (event) =>
      event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    request.onload = () => {
      if (request.status === 201) resolve(JSON.parse(request.responseText).assetId);
      else reject(new Error(uploadErrors[request.status] ?? uploadErrors[503]));
    };
    request.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    request.send(form);
  });
}
