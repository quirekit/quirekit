import { OFDSourceError } from "../../preservation/error";
import { decodeBMP } from "./bmp/decode";
import { decodeJBIG2 } from "./jbig2/decode";
import { decodeGIF } from "./gif/decode";
import { encodeBilevelPNG, encodeRGBAPNG } from "./png";
import { decodeTIFF } from "./tiff/decode";
import { hasTIFFHeader } from "./tiff/directory";
import type { OFDPreviewRaster } from "./types";

/** Converted images by their source bytes, so reading the scene again does not decode them again. */
const converted = new WeakMap<Uint8Array, OFDPreviewRaster>();

/**
 * Returns image bytes renderers can draw: PNG and JPEG directly, BMP, TIFF, JBIG2 and the first frame of GIF converted to PNG.
 * @param data - Image resource bytes. @param path - Package path, whose extension identifies JBIG2 stored without its file header.
 * @returns PNG or JPEG bytes.
 */
export function readPreviewRaster(data: Uint8Array, path = ""): OFDPreviewRaster {
  if (data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47) {
    return { data, mime: "image/png" };
  }
  if (data[0] === 0xff && data[1] === 0xd8) {
    return { data, mime: "image/jpeg" };
  }

  const cached = converted.get(data);
  if (cached) return cached;
  let png: Uint8Array;
  if (data[0] === 0x42 && data[1] === 0x4d) png = encodeRGBAPNG(decodeBMP(data));
  else if (hasTIFFHeader(data)) png = encodeRGBAPNG(decodeTIFF(data));
  else if ((data[0] === 0x97 && data[1] === 0x4a && data[2] === 0x42 && data[3] === 0x32) || /\.(?:jb2|jbig2?)$/iu.test(path)) {
    png = encodeBilevelPNG(decodeJBIG2(data));
  } else if (data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46) png = encodeRGBAPNG(decodeGIF(data));
  else throw new OFDSourceError("此图片容器需要扩展预览能力。");
  const raster = { data: png, mime: "image/png" } as const;
  converted.set(data, raster);
  return raster;
}
