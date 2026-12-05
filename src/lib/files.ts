import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { prisma } from "./prisma";
import { AppError } from "./errors";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain"]);

export async function storeMediaAsset(input: {
  userId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}) {
  if (input.bytes.length === 0) throw new AppError("The file is empty.");
  if (input.bytes.length > MAX_BYTES) throw new AppError("Files must be 2 MB or smaller.");
  if (!ALLOWED.has(input.mimeType)) {
    throw new AppError("Upload a PNG, JPEG, WEBP, PDF, or plain text file.");
  }
  const safe = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 80) || "upload";
  const storedName = `${randomUUID()}-${safe}`;
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, storedName), input.bytes);
  return prisma.mediaAsset.create({
    data: {
      userId: input.userId,
      fileName: input.fileName.slice(0, 180) || safe,
      mimeType: input.mimeType,
      byteSize: input.bytes.length,
      url: `/uploads/${storedName}`,
    },
  });
}

export function uploadPathFromUrl(url: string) {
  if (!url.startsWith("/uploads/")) return null;
  const name = url.slice("/uploads/".length);
  if (!name || name.includes("..") || name.includes("/") || name.includes("\\")) return null;
  return path.join(process.cwd(), "public", "uploads", name);
}

export async function removeStoredFile(url: string) {
  const fullPath = uploadPathFromUrl(url);
  if (!fullPath) return;
  await unlink(fullPath).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
}

export async function readUpload(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || file.size === 0) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  return { fileName: file.name || "upload", mimeType: file.type || "application/octet-stream", bytes };
}
