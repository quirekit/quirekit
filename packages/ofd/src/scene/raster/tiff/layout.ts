import { OFDSourceError } from "../../../preservation/error";
import { readTIFFIntegers } from "./directory";
import type { TIFFDirectory, TIFFLayout } from "./types";

/** @param directory - TIFF image directory. @returns Validated strip and sample layout. */
export function readTIFFLayout(directory: TIFFDirectory): TIFFLayout {
  /** @param tag - TIFF field identifier. @param fallback - Value when missing. @returns The present or default value. */
  const scalar = (tag: number, fallback: number): number => readTIFFIntegers(directory, tag, 1)?.at(0) ?? fallback;
  const width = scalar(256, 0), height = scalar(257, 0);
  if (width < 1 || height < 1 || width * height > 64_000_000) throw new OFDSourceError("TIFF 图像尺寸无效。");
  if (directory.entries.has(330)) throw new OFDSourceError("暂不支持 TIFF 子图像目录。");
  if (directory.entries.has(322) || directory.entries.has(324)) throw new OFDSourceError("暂不支持 TIFF 平铺图像。");
  if (directory.entries.has(34675)) throw new OFDSourceError("暂不支持带 ICC 配置的 TIFF 图像。");
  const compression = scalar(259, 1), fillOrder = scalar(266, 1), orientation = scalar(274, 1);
  if (![1, 2, 5, 8, 32773, 32946].includes(compression)) throw new OFDSourceError("暂不支持该 TIFF 压缩方式。");
  if (orientation < 1 || orientation > 8) throw new OFDSourceError("TIFF 图像方向无效。");
  const photometric = scalar(262, -1);
  if (![0, 1, 2, 3].includes(photometric)) throw new OFDSourceError("暂不支持该 TIFF 色彩解释。");
  if (scalar(284, 1) !== 1) throw new OFDSourceError("暂不支持 TIFF 样本分平面存储。");

  // Baseline grayscale and palette images have one colour sample. RGB may carry one extra alpha sample.
  const baseSamples = photometric === 2 ? 3 : 1, samples = scalar(277, 1);
  const alpha = scalar(338, 0);
  const hasAlpha = alpha === 1 || alpha === 2;
  if (samples !== baseSamples + Number(hasAlpha) || (alpha !== 0 && !hasAlpha) || (photometric === 3 && hasAlpha)) {
    throw new OFDSourceError("暂不支持该 TIFF 样本布局。");
  }
  const depths = readTIFFIntegers(directory, 258, samples), formats = readTIFFIntegers(directory, 339, samples);
  const bits = depths?.at(0) ?? 1;
  if (![1, 2, 4, 8, 16].includes(bits) || (photometric === 2 && bits < 8) || (photometric === 3 && bits > 8)) {
    throw new OFDSourceError("暂不支持该 TIFF 样本位数。");
  }
  for (let index = 0; index < samples; index++) {
    if ((depths?.at(index) ?? 1) !== bits || (formats?.at(index) ?? 1) !== 1) {
      throw new OFDSourceError("暂不支持该 TIFF 样本格式。");
    }
  }
  if (compression === 2 && (bits !== 1 || samples !== 1 || photometric > 1)) {
    throw new OFDSourceError("TIFF 改进霍夫曼压缩需要二值像素。");
  }
  if (fillOrder !== 1 && (fillOrder !== 2 || bits >= 8 || (compression !== 1 && compression !== 2))) {
    throw new OFDSourceError("暂不支持该 TIFF 位顺序。");
  }
  const predictor = scalar(317, 1);
  if (predictor !== 1 && (predictor !== 2 || (compression !== 5 && compression !== 8 && compression !== 32946))) {
    throw new OFDSourceError("暂不支持该 TIFF 差分预测。");
  }
  const palette = photometric === 3 ? readTIFFIntegers(directory, 320, 3 * 2 ** bits) : undefined;
  if (photometric === 3 && !palette) throw new OFDSourceError("TIFF 图像缺少调色板。");

  const rowsPerStrip = scalar(278, height);
  if (rowsPerStrip < 1) throw new OFDSourceError("TIFF 条带行数无效。");
  const strips = Math.ceil(height / rowsPerStrip);
  const stripOffsets = readTIFFIntegers(directory, 273, strips), stripLengths = readTIFFIntegers(directory, 279, strips);
  if (!stripOffsets || !stripLengths) throw new OFDSourceError("TIFF 图像缺少条带目录。");
  for (let index = 0; index < strips; index++) {
    const offset = stripOffsets.at(index), length = stripLengths.at(index);
    if (offset < 8 || length === 0 || offset + length > directory.view.byteLength) {
      throw new OFDSourceError("TIFF 条带数据范围无效。");
    }
  }
  return { width, height, samples, bits, photometric, alpha, palette, orientation, reverseBits: fillOrder === 2,
    horizontalPrediction: predictor === 2, rowsPerStrip, stripOffsets, stripLengths, compression };
}
