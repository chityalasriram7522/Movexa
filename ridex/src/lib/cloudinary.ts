import { v2 as cloudinary } from "cloudinary";
import fs from "fs";
import path from "path";
import crypto from "crypto";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

async function saveFileLocally(
  file: File,
  buffer: Buffer,
  folder: string
): Promise<string> {
  try {
    // Sanitize folder to a clean relative subfolder, e.g. "movexa/docs" -> "docs", "movexa/vehicles" -> "vehicles"
    const cleanFolder =
      folder.replace(/^movexa\/?/, "").replace(/[^a-zA-Z0-9_-]/g, "") || "uploads";
    const uploadDir = path.join(process.cwd(), "public", "uploads", cleanFolder);

    await fs.promises.mkdir(uploadDir, { recursive: true });

    // Derive file extension safely
    const originalExt = path.extname(file.name || "").toLowerCase();
    const safeExt =
      originalExt && originalExt.length <= 5
        ? originalExt
        : file.type === "application/pdf"
        ? ".pdf"
        : file.type === "image/png"
        ? ".png"
        : file.type === "image/webp"
        ? ".webp"
        : ".jpg";

    const fileName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`;
    const filePath = path.join(uploadDir, fileName);

    await fs.promises.writeFile(filePath, buffer);
    return `/uploads/${cleanFolder}/${fileName}`;
  } catch (diskErr) {
    console.warn("Local disk write failed, using data URI fallback:", diskErr);
    const mime = file.type || "application/octet-stream";
    return `data:${mime};base64,${buffer.toString("base64")}`;
  }
}

export async function uploadOnCloudinary(
  file: File,
  folder = "movexa"
): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const hasCloudinaryConfig = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

  if (!hasCloudinaryConfig) {
    return saveFileLocally(file, buffer, folder);
  }

  try {
    const uploadPromise = new Promise<string>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: "auto",
        },
        (error, result) => {
          if (error || !result) {
            return reject(error || new Error("Cloudinary upload failed"));
          }
          resolve(result.secure_url);
        }
      );

      uploadStream.end(buffer);
    });

    // Timeout after 15 seconds if Cloudinary hangs
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Cloudinary upload timed out")), 15000)
    );

    return await Promise.race([uploadPromise, timeoutPromise]);
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : JSON.stringify(error);
    console.warn(
      `[Cloudinary] Upload failed (${errMsg}), falling back to local storage.`
    );
    return saveFileLocally(file, buffer, folder);
  }
}

export default cloudinary;
