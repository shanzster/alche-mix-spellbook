/**
 * Profile pictures — prepared in the browser, stored INLINE on the user's doc.
 *
 * Why inline and not Firebase Storage: the project has no Storage bucket (and
 * new buckets need the Blaze plan), while the scavenger hunt already proved
 * the pattern of keeping small JPEG data URLs inside Firestore docs. An avatar
 * is centre-cropped to a square, drawn at AVATAR_PX, and re-encoded at falling
 * JPEG quality until it fits AVATAR_MAX_BYTES — about the weight of a short
 * paragraph of text, so teacher rosters that read every student doc stay
 * light. Swap `fileToAvatarDataUrl` for an upload + URL when Storage arrives;
 * nothing else needs to change (`photoURL` stays a string).
 */

export const AVATAR_PX = 256;
export const AVATAR_MAX_BYTES = 48 * 1024;
export const AVATAR_INPUT_MAX_BYTES = 12 * 1024 * 1024;

export class AvatarError extends Error {}

/** Rough byte size of a base64 data URL's payload. */
export function dataUrlBytes(dataUrl: string): number {
  const i = dataUrl.indexOf(",");
  const b64 = i >= 0 ? dataUrl.slice(i + 1) : dataUrl;
  return Math.floor((b64.length * 3) / 4);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new AvatarError("That file couldn't be read as an image."));
    };
    img.src = url;
  });
}

/**
 * Turn a picked image file into a square, compressed JPEG data URL ready to be
 * written to `users/{uid}.photoURL`. Throws `AvatarError` with a sentence the
 * UI can show as-is.
 */
export async function fileToAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new AvatarError("Pick an image file (JPG, PNG, WebP or HEIC).");
  if (file.size > AVATAR_INPUT_MAX_BYTES) throw new AvatarError("That image is over 12 MB — choose a smaller one.");

  const img = await loadImage(file);
  const side = Math.min(img.width, img.height);
  if (side < 32) throw new AvatarError("That image is too small to use.");
  const sx = Math.round((img.width - side) / 2);
  const sy = Math.round((img.height - side) / 2);

  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_PX;
  canvas.height = AVATAR_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new AvatarError("Your browser couldn't process the image.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // Flatten transparency onto parchment so PNG logos don't come out black.
  ctx.fillStyle = "#f3ead8";
  ctx.fillRect(0, 0, AVATAR_PX, AVATAR_PX);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_PX, AVATAR_PX);

  for (const q of [0.86, 0.78, 0.7, 0.6, 0.5, 0.4]) {
    const out = canvas.toDataURL("image/jpeg", q);
    if (dataUrlBytes(out) <= AVATAR_MAX_BYTES) return out;
  }
  throw new AvatarError("That image wouldn't compress enough — try a simpler photo.");
}
