/** Detects the image type from its first bytes; the browser-supplied type is not trusted. */
export function sniffImage(bytes: Uint8Array): { ext: string; type: string } | null {
  const b = (i: number) => bytes[i] ?? -1;
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47)
    return { ext: 'png', type: 'image/png' };
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (b(0) === 0x47 && b(1) === 0x49 && b(2) === 0x46) return { ext: 'gif', type: 'image/gif' };
  if (
    b(0) === 0x52 &&
    b(1) === 0x49 &&
    b(2) === 0x46 &&
    b(3) === 0x46 &&
    b(8) === 0x57 &&
    b(9) === 0x45 &&
    b(10) === 0x42 &&
    b(11) === 0x50
  ) {
    return { ext: 'webp', type: 'image/webp' };
  }
  return null;
}
