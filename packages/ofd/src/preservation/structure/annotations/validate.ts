import { OFDSourceError } from "../../error";
import type {
  OFDAnnotationAppearance,
  OFDAnnotationText,
  OFDEditAnnotationsChange,
  OFDNewAnnotation
} from "./types";

const types = new Set(["Link", "Path", "Highlight", "Stamp", "Watermark"]);
/** Characters XML 1.0 does not allow. */
const control = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u;

/**
 * @param value - Untrusted box.
 * @returns Whether it is finite with a positive extent.
 */
function validBox(
  value: { x: number; y: number; width: number; height: number } | undefined
): boolean {
  return (
    !!value &&
    [value.x, value.y, value.width, value.height].every(Number.isFinite) &&
    value.width > 0 &&
    value.height > 0
  );
}

/**
 * @param appearance - Untrusted appearance.
 * @param font - Whether a font ID is a resource of the document.
 * @returns Whether it can be written.
 */
function validAppearance(
  appearance: OFDAnnotationAppearance | undefined,
  font: (id: string) => boolean
): boolean {
  const color = (value: { color: readonly number[]; alpha: number } | undefined) =>
    value === undefined ||
    (value.color?.length === 3 &&
      [...value.color, value.alpha].every(
        channel => Number.isInteger(channel) && channel >= 0 && channel <= 255
      ));
  const texts: readonly OFDAnnotationText[] = Array.isArray(appearance?.texts)
    ? appearance!.texts!
    : [];
  return (
    !!appearance &&
    validBox(appearance.boundary) &&
    Array.isArray(appearance.paths) &&
    (appearance.texts === undefined || Array.isArray(appearance.texts)) &&
    appearance.paths.length + texts.length > 0 &&
    appearance.paths.length + texts.length <= 1000 &&
    appearance.paths.every(
      path =>
        validBox(path.boundary) &&
        Array.isArray(path.commands) &&
        path.commands.length > 0 &&
        (path.fill || path.stroke) &&
        color(path.fill) &&
        color(path.stroke) &&
        (!path.stroke || (Number.isFinite(path.stroke.width) && path.stroke.width > 0))
    ) &&
    texts.every(
      text =>
        validBox(text.boundary) &&
        typeof text.font === "string" &&
        /^\d+$/u.test(text.font) &&
        font(text.font) &&
        Number.isFinite(text.size) &&
        text.size > 0 &&
        !!text.fill &&
        color(text.fill) &&
        Array.isArray(text.codes) &&
        text.codes.length > 0 &&
        text.codes.every(
          code =>
            writable(code.text) &&
            typeof code.text === "string" &&
            [code.x, code.y].every(Number.isFinite) &&
            (code.deltaX === undefined || code.deltaX.every(Number.isFinite))
        )
    )
  );
}

/**
 * @param text - Untrusted strings.
 * @returns Whether every one can be written as XML text.
 */
const writable = (...text: (string | undefined)[]) =>
  text.every(value => value === undefined || (typeof value === "string" && !control.test(value)));

/**
 * @param annotation - Untrusted new annotation.
 * @param pages - Page IDs of the document.
 */
export function validateNewAnnotation(
  annotation: OFDNewAnnotation,
  pages: ReadonlySet<string>,
  font: (id: string) => boolean
): void {
  const parameters = Object.entries(annotation?.parameters ?? {});
  if (
    !annotation ||
    !pages.has(annotation.pageId) ||
    !types.has(annotation.type) ||
    typeof annotation.creator !== "string" ||
    !annotation.creator ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(annotation.lastModDate) ||
    !validAppearance(annotation.appearance, font) ||
    !writable(annotation.creator, annotation.subtype, annotation.remark, ...parameters.flat()) ||
    parameters.some(([name]) => !name)
  ) {
    throw new OFDSourceError("Invalid new annotation.");
  }
}

/**
 * @param update - Untrusted change of an existing annotation.
 */
export function validateAnnotationUpdate(
  update: NonNullable<OFDEditAnnotationsChange["update"]>[number],
  font: (id: string) => boolean
): void {
  const parameters = Object.entries(update.parameters ?? {});
  if (
    (update.lastModDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/u.test(update.lastModDate)) ||
    (update.visible !== undefined && typeof update.visible !== "boolean") ||
    (update.print !== undefined && typeof update.print !== "boolean") ||
    (update.appearance !== undefined && !validAppearance(update.appearance, font)) ||
    !writable(update.remark ?? undefined, ...parameters.flat()) ||
    parameters.some(([name]) => !name)
  ) {
    throw new OFDSourceError("Invalid annotation update.");
  }
}
