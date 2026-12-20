import type { QuireKitQRCodeErrorCorrection, QuireKitQRCodeStatus } from "@quirekit/ui/shared";

// Maximum QR version 40 payloads for a single segment at each correction level.
const digits = { L: 7089, M: 5596, Q: 3993, H: 3057 };
const alphanumeric = { L: 4296, M: 3391, Q: 2420, H: 1852 };
const bytes = { L: 2953, M: 2331, Q: 1663, H: 1273 };

/**
 * Ark encodes synchronously inside its hook. Reject over-capacity input before
 * entering that hook so even server rendering can show the localized fallback.
 * @param value - Untrimmed QR payload.
 * @param level - Requested error correction.
 * @returns Whether the encoder can process the payload in its selected mode.
 */
export function qrCodeStatus(value: string, level: QuireKitQRCodeErrorCorrection): QuireKitQRCodeStatus {
  if (!value) return "empty";
  if (value.length > digits[level]) return "error";
  if (/^[0-9]+$/.test(value)) return "ready";
  if (/^[A-Z0-9 $%*+./:-]+$/.test(value)) return value.length <= alphanumeric[level] ? "ready" : "error";
  // A lone surrogate is invalid for the URI-based byte encoder used by Ark.
  if (value.length > bytes[level] || /[\uD800-\uDFFF]/u.test(value)) return "error";
  return new TextEncoder().encode(value).length <= bytes[level] ? "ready" : "error";
}
