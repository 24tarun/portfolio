import type { Post } from "./blog";
import { PENDING_ASSET, referencedAssets } from "./blog-assets";
export { referencedAssets } from "./blog-assets";

export type EditorPost = Post & { revision?: string };
export type PendingImage = { path: string; name: string; blob: Blob };
export type StagedImage = { path: string; sha: string };
export const IMAGE_LIMIT = 3 * 1024 * 1024;
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/avif,application/pdf";
export const PDF_LIMIT = 4 * 1024 * 1024;
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif",
};
export const IMAGE_PATH = PENDING_ASSET;
export const SHA = /^[a-f0-9]{40}$/;
export const referencedImages = referencedAssets;
export function imageMarkdown(name: string, path: string) {
  const alt = name.replace(/\.[^.]+$/, "").replace(/[\[\]\\\r\n]/g, " ").trim();
  return path.endsWith(".pdf") ? `[[pdf:${path}]]` : `![${alt}](${path})`;
}
export function insertAt(body: string, start: number, end: number, content: string, block = false) {
  const before = body.slice(0, start);
  const after = body.slice(end);
  const prefix = block && before && !before.endsWith("\n\n") ? before.endsWith("\n") ? "\n" : "\n\n" : "";
  const suffix = block && !after.startsWith("\n\n") ? after.startsWith("\n") ? "\n" : "\n\n" : "";
  return { body: before + prefix + content + suffix + after, caret: before.length + prefix.length + content.length + suffix.length };
}
export function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
