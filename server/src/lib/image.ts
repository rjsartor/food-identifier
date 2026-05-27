import sharp from "sharp";

const LONG_EDGE = Number(process.env.RESIZE_LONG_EDGE_PX ?? 1024);

export async function resizeImage(
  bytes: Uint8Array,
): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const out = await sharp(bytes)
    .rotate()
    .resize({
      width: LONG_EDGE,
      height: LONG_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85 })
    .toBuffer();

  return { bytes: new Uint8Array(out), mimeType: "image/jpeg" };
}
