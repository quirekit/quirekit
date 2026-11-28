import type { QuireUnavailableImageCopy } from "./types";

/** Built-in captions per product language. */
const unavailableImageCopy: Readonly<Record<"zh-CN" | "en", QuireUnavailableImageCopy>> = {
  "zh-CN": { missing: "图片资源缺失", unsupported: "图片格式不受支持", unreadable: "图片无法读取" },
  en: { missing: "Image file missing", unsupported: "Image format not supported", unreadable: "Image could not be read" }
};

/**
 * Reads built-in unavailable-image captions in the document's interface language.
 * Hosts with their own locale setting pass captions explicitly instead.
 *
 * @param ownerDocument - Document hosting the mounted view.
 * @returns Chinese captions for a `zh*` root language, otherwise English.
 */
export function resolveQuireUnavailableImageCopy(ownerDocument: Document): QuireUnavailableImageCopy {
  const language = ownerDocument.documentElement?.getAttribute("lang") ?? "en";
  return unavailableImageCopy[language.toLowerCase().startsWith("zh") ? "zh-CN" : "en"];
}

/**
 * @param locale - Product locale, such as `zh-CN` or `en-US`.
 * @returns Built-in captions for that locale, English unless it is Chinese.
 */
export function readQuireUnavailableImageCopy(locale: string): QuireUnavailableImageCopy {
  return unavailableImageCopy[locale.toLowerCase().startsWith("zh") ? "zh-CN" : "en"];
}
