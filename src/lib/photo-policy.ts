export const maxPhotoBytes = 10 * 1024 * 1024;
export const photoFormats = {
  "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp",
  "image/gif": "gif", "image/avif": "heif",
} as const;

export function photoError(file: Pick<File, "type" | "size">) {
  if (!Object.hasOwn(photoFormats, file.type)) return "Choose a JPEG, PNG, WebP, GIF or AVIF image.";
  if (!file.size) return "The image is empty.";
  if (file.size > maxPhotoBytes) return "Each photo must be 10 MB or smaller.";
}
