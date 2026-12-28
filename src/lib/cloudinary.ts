import { v2 as cloudinary } from "cloudinary";
import { photoFolder } from "./photos";

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function uploadImage(file: string, name?: string) {
  const result = await cloudinary.uploader.upload(file, {
    folder: photoFolder, public_id: name, overwrite: false,
  });
  if (!result.secure_url || (name && result.public_id !== photoFolder + "/" + name)) {
    throw new Error("Unexpected upload response");
  }
  return result.secure_url;
}

export async function destroyImage(publicId: string) {
  const response = await cloudinary.uploader.destroy(publicId, { invalidate: true });
  if (response.result !== "ok" && response.result !== "not found") {
    throw new Error("Could not confirm image removal");
  }
}
