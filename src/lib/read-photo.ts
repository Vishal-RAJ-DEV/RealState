import sharp from "sharp";
import { maxPhotoBytes, photoError, photoFormats } from "./photo-policy";

// Bound multipart overhead as well as the file, even without a Content-Length header.
const maxBody = maxPhotoBytes + 64 * 1024;

async function photoForm(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!request.body || !/^multipart\/form-data\s*;/i.test(type)) return null;
  if (Number(request.headers.get("content-length")) > maxBody) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBody) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new Response(Buffer.concat(chunks), { headers: { "content-type": type } }).formData();
}

export async function readPhoto(request: Request): Promise<{ error: string } | { image: string }> {
  const form = await photoForm(request).catch(() => null);
  const files = form?.getAll("file");
  if (!form || !files || files.length !== 1 || typeof files[0] === "string" || Array.from(form.keys()).length !== 1) {
    return { error: "Choose one image file." };
  }
  const file = files[0];
  const error = photoError(file);
  if (error) return { error };

  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 40_000_000, animated: true, failOn: "warning",
    });
    const info = await source.metadata();
    if (info.format !== photoFormats[file.type as keyof typeof photoFormats] ||
        (info.format === "heif" && info.compression !== "av1")) {
      return { error: "Image content does not match its file type." };
    }
    // Decode and re-encode so metadata and unrelated trailing bytes are not uploaded.
    const clean = await source.autoOrient().toBuffer();
    if (clean.length > maxPhotoBytes) return { error: "Please use a smaller image." };
    return { image: `data:${file.type};base64,${clean.toString("base64")}` };
  } catch {
    return { error: "Image could not be decoded. Choose a valid image up to 40 megapixels." };
  }
}
