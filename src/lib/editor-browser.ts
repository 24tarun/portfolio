import { IMAGE_LIMIT, IMAGE_TYPES, PDF_LIMIT, type EditorPost, type PendingImage } from "./blog-editor";

export type Recovery = { post: EditorPost; urlSlug: string; images: PendingImage[] };
function openRecovery(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("portfolio-editor", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("work");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function recover(login: string): Promise<Recovery | undefined> {
  const db = await openRecovery();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("work").objectStore("work").get(login);
      request.onsuccess = () => resolve(request.result as Recovery | undefined);
      request.onerror = () => reject(request.error);
    });
  } finally { db.close(); }
}
export async function storeRecovery(login: string, value: Recovery | null) {
  const db = await openRecovery();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("work", "readwrite");
      const store = tx.objectStore("work");
      if (value) store.put(value, login); else store.delete(login);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
}

export async function prepareImage(file: File): Promise<PendingImage> {
  if (file.type === "application/pdf" && file.size) {
    if (file.size > PDF_LIMIT) throw new Error(`${file.name}: PDFs must be at most 4 MiB.`);
    return { path: `./attachments/${crypto.randomUUID()}.pdf`, name: file.name, blob: file };
  }
  if (!IMAGE_TYPES[file.type] || !file.size) throw new Error(`${file.name}: choose a JPEG, PNG, WebP, GIF, AVIF or PDF file.`);
  let blob: Blob = file;
  // Preserve animation and transparency in GIFs. Other large photos are compressed locally.
  if (file.type !== "image/gif" && file.size > 800 * 1024) {
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (bitmap) try {
      const canvas = document.createElement("canvas");
      const factor = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * factor));
      canvas.height = Math.max(1, Math.round(bitmap.height * factor));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not optimize the image.");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const optimized = await toBlob(canvas, "image/webp", 0.85);
      if (optimized && optimized.size < file.size && IMAGE_TYPES[optimized.type]) blob = optimized;
      if (blob.size > IMAGE_LIMIT) {
        const smaller = await toBlob(canvas, "image/webp", 0.65);
        if (smaller && smaller.size < blob.size && IMAGE_TYPES[smaller.type]) blob = smaller;
      }
    } finally { bitmap.close(); }
  }
  if (blob.size > IMAGE_LIMIT) throw new Error(`${file.name}: image exceeds 3 MiB after optimization. Resize it or choose a smaller file.`);
  return { path: `./images/${crypto.randomUUID()}.${IMAGE_TYPES[blob.type]}`, name: file.name, blob };
}

// Match the textarea's rendered text layout and locate the closest caret at the drop point.
// The temporary mirror is removed immediately and never changes the editor's value.
export function caretAtPoint(input: HTMLTextAreaElement, x: number, y: number) {
  const box = input.getBoundingClientRect();
  const style = getComputedStyle(input);
  const mirror = document.createElement("div");
  const content = document.createElement("div");
  Object.assign(mirror.style, {
    position: "fixed", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    overflow: "hidden", zIndex: "2147483647", opacity: "0", pointerEvents: "auto",
    boxSizing: "border-box", border: style.border, padding: "0", margin: "0",
  });
  for (const property of ["font", "letterSpacing", "lineHeight", "tabSize", "textAlign", "textIndent", "wordSpacing", "padding", "direction"] as const) {
    content.style[property] = style[property];
  }
  Object.assign(content.style, { boxSizing: "border-box", width: `${input.clientWidth}px`, position: "relative",
    top: `-${input.scrollTop}px`, left: `-${input.scrollLeft}px`, whiteSpace: "pre-wrap", overflowWrap: "break-word" });
  const node = document.createTextNode(input.value + "\u200b");
  content.appendChild(node);
  mirror.appendChild(content);
  document.body.appendChild(mirror);
  try {
    const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
    const position = doc.caretPositionFromPoint?.(x, y);
    const range = position ? null : doc.caretRangeFromPoint?.(x, y);
    const target = position?.offsetNode ?? range?.startContainer;
    const offset = position?.offset ?? range?.startOffset;
    if (target === node && offset !== undefined) return Math.min(offset, input.value.length);
    // A drop below the last rendered line belongs at the end of the document.
    if (y >= content.getBoundingClientRect().bottom) return input.value.length;
    return input.selectionStart;
  } finally { mirror.remove(); }
}
