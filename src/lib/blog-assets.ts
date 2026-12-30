export const POST_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ASSET_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif", pdf: "application/pdf",
};
export const POST_ASSET = /^\.\/(?:images\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:jpe?g|png|webp|gif|avif)|attachments\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.pdf)$/i;
export const PENDING_ASSET = /^\.\/(?:images\/[a-f0-9-]{36}\.(?:jpg|png|webp|gif|avif)|attachments\/[a-f0-9-]{36}\.pdf)$/;
export function postFolder(slug: string) { return `content/blog/${slug}/`; }
export function postPath(slug: string) { return postFolder(slug) + "index.md"; }
export function assetPath(slug: string, relative: string) {
  if (!POST_SLUG.test(slug) || !POST_ASSET.test(relative)) throw new Error("Invalid post asset path.");
  return postFolder(slug) + relative.slice(2);
}
export function assetUrl(slug: string, url: string) {
  if (!POST_ASSET.test(url)) return url;
  return POST_SLUG.test(slug) ? `/blog/${slug}/media/${url.slice(2)}` : url;
}
export function referencedAssets(body: string): Set<string> {
  const result = new Set<string>();
  for (const match of body.matchAll(/\[[^\]\n]*\]\((\.\/[^)\s]+)\)|\[\[pdf:(\.\/[^\]\s]+)\]\]/g)) {
    const relative = match[1] || match[2];
    if (POST_ASSET.test(relative)) result.add(relative);
  }
  return result;
}
