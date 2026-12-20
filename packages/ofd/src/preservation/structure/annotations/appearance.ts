import { formatOFDBox, formatOFDNumber } from "../../../writer/format";
import { OFDSourceError } from "../../error";
import { ofdChildName } from "../../xml/names";
import type { OFDOwnedAnnotation } from "./types";

const types = new Set(["Link", "Path", "Highlight", "Stamp", "Watermark"]);

/**
 * @param value - Arbitrary text.
 * @returns XML-escaped text or attribute value.
 */
export function escapeAnnotationText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * @param annotation - Untrusted owned annotation.
 * @param pages - Page IDs of the document.
 */
export function validate(annotation: OFDOwnedAnnotation, pages: ReadonlySet<string>): void {
  const box = (value: { x: number; y: number; width: number; height: number }) =>
    [value?.x, value?.y, value?.width, value?.height].every(Number.isFinite) &&
    value.width > 0 &&
    value.height > 0;
  if (
    !annotation ||
    !pages.has(annotation.pageId) ||
    !types.has(annotation.type) ||
    typeof annotation.creator !== "string" ||
    !annotation.creator ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(annotation.lastModDate) ||
    typeof annotation.visible !== "boolean" ||
    typeof annotation.print !== "boolean" ||
    (annotation.remark !== undefined && typeof annotation.remark !== "string") ||
    !box(annotation.boundary) ||
    !Array.isArray(annotation.fills) ||
    annotation.fills.length > 1000 ||
    annotation.fills.some(
      fill =>
        !box(fill.boundary) ||
        fill.color.length !== 3 ||
        [...fill.color, fill.alpha].some(
          value => !Number.isInteger(value) || value < 0 || value > 255
        )
    ) ||
    Object.entries(annotation.parameters ?? {}).some(
      ([name, value]) => !name || typeof value !== "string"
    ) ||
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(
      annotation.creator +
        (annotation.remark ?? "") +
        Object.entries(annotation.parameters ?? {})
          .flat()
          .join("")
    )
  ) {
    throw new OFDSourceError("Invalid owned annotation.");
  }
}

/**
 * Serializes one owned annotation with a filled-rectangle appearance, its elements in the `ofd` prefix.
 * @param annotation - Validated annotation.
 * @param subtype - Ownership marker.
 * @param name - Names the `Annot` element in the file it goes into.
 * @param id - Allocates the next document-unique ID.
 * @param archive - Whether to fix the appearance for a management annotation.
 * @returns Complete `Annot` XML.
 */
export function serialize(
  annotation: OFDOwnedAnnotation,
  subtype: string,
  name: (local: string, opening?: boolean) => string,
  id: () => number,
  archive = false
): string {
  const tag = ofdChildName;
  const parameters = Object.entries(annotation.parameters ?? {}).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  const fills = annotation.fills.map(fill => {
    const { width, height } = fill.boundary;
    const w = formatOFDNumber(width);
    const h = formatOFDNumber(height);
    return (
      `<${tag("PathObject")} ID="${id()}" Boundary="${formatOFDBox(fill.boundary)}" Fill="true" Stroke="false">` +
      `<${tag("FillColor")} Value="${fill.color.join(" ")}" Alpha="${fill.alpha}"/>` +
      `<${tag("AbbreviatedData")}>M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} C</${tag("AbbreviatedData")}></${tag("PathObject")}>`
    );
  });
  return (
    `<${name("Annot")} ID="${id()}" Type="${annotation.type}" Creator="${escapeAnnotationText(annotation.creator)}" LastModDate="${annotation.lastModDate}"` +
    ` Subtype="${escapeAnnotationText(subtype)}" Visible="${annotation.visible}" Print="${annotation.print}" ReadOnly="${archive}"${archive ? ' NoZoom="true" NoRotate="true"' : ""}>` +
    (annotation.remark !== undefined
      ? `<${tag("Remark")}>${escapeAnnotationText(annotation.remark)}</${tag("Remark")}>`
      : "") +
    (parameters.length
      ? `<${tag("Parameters")}>${parameters.map(([name, value]) => `<${tag("Parameter")} Name="${escapeAnnotationText(name)}">${escapeAnnotationText(value)}</${tag("Parameter")}>`).join("")}</${tag("Parameters")}>`
      : "") +
    `<${tag("Appearance")} Boundary="${formatOFDBox(annotation.boundary)}">${fills.join("")}</${tag("Appearance")}></${name("Annot", false)}>`
  );
}
