import { Type } from "typebox";
import { Check } from "typebox/value";
import type { OcrResult } from "./types";

/** Original raster dimensions used in the OCR interchange format. */
const ocrImageSizeSchema = Type.Object({
  width: Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER }),
  height: Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER })
}, { additionalProperties: false });

/** Portable JSON Schema for the OCR v1 result. */
export const ocrResultSchema = Type.Object({
  version: Type.Literal(1),
  image: ocrImageSizeSchema,
  regions: Type.Array(Type.Object({
    text: Type.String({ minLength: 1 }),
    bounds: Type.Optional(Type.Object({
      x: Type.Number({ minimum: 0 }),
      y: Type.Number({ minimum: 0 }),
      width: Type.Number({ exclusiveMinimum: 0 }),
      height: Type.Number({ exclusiveMinimum: 0 })
    }, { additionalProperties: false })),
    confidence: Type.Optional(Type.Number({ minimum: 0, maximum: 1 }))
  }, { additionalProperties: false }))
}, { $schema: "https://json-schema.org/draft/2020-12/schema", additionalProperties: false });

/**
 * Validates and detaches recognition from an engine or a JSON transport.
 * @param value - Untrusted response.
 * @returns Versioned text and geometry owned by the caller.
 */
export function readOcrResult(value: unknown): OcrResult {
  if (!Check(ocrResultSchema, value)) throw new TypeError("Invalid OCR result format.");
  const image = { ...value.image };
  const regions = value.regions.map(region => {
    if (!region.text.trim()) throw new TypeError("OCR regions must contain text.");
    const box = region.bounds;
    if (box && (![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
      box.x + box.width > image.width || box.y + box.height > image.height)) {
      throw new TypeError("OCR bounds fall outside the original image.");
    }
    if (region.confidence !== undefined && !Number.isFinite(region.confidence)) {
      throw new TypeError("OCR confidence must be finite.");
    }
    return box ? { ...region, bounds: { ...box } } : { ...region };
  });
  return { version: 1, image, regions };
}
