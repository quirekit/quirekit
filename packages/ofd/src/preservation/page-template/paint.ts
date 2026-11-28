import { formatOFDBox, formatOFDMatrix, formatOFDPath } from "../../writer/format";
import { OFDSourceError } from "../error";
import { ofdNamespace } from "../xml/parse";
import type { OFDPageTemplateImage, OFDPageTemplatePath } from "./types";

/**
 * @param value - Candidate.
 * @returns Whether it is a finite number within page range.
 */
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 100_000;

/**
 * Serializes template content: one layer of filled paths with explicit paint, so readers never fall back to defaults,
 * then images. The layer type matches the template's paint order, so readers that order layers by type agree with it.
 * @param layerId - Layer ID.
 * @param paths - Validated paths.
 * @param type - Layer type.
 * @param images - Images whose resources the caller has resolved.
 * @returns Template page XML.
 */
export function serializePageTemplate(
  layerId: string,
  paths: readonly OFDPageTemplatePath[],
  type: "Background" | "Foreground",
  images: readonly OFDPageTemplateImage[] = []
): string {
  const objects =
    paths
      .map(path => {
        const box = path.boundary;

        if (
          ![box?.x, box?.y, box?.width, box?.height].every(finite) ||
          box.width <= 0 ||
          box.height <= 0 ||
          !/^#[\da-f]{6}$/iu.test(path.fill) ||
          (path.alpha !== undefined &&
            (!Number.isInteger(path.alpha) || path.alpha < 0 || path.alpha > 255)) ||
          (path.ctm !== undefined &&
            (!Array.isArray(path.ctm) || path.ctm.length !== 6 || !path.ctm.every(finite))) ||
          !Array.isArray(path.commands) ||
          path.commands.length < 2 ||
          path.commands.length > 50_000 ||
          path.commands[0]?.type !== "move" ||
          !path.commands.every(command =>
            Object.values(command).every(
              value => typeof value === "string" || typeof value === "boolean" || finite(value)
            )
          )
        ) {
          throw new OFDSourceError("Invalid page template path.");
        }

        const rgb = [1, 3, 5].map(at => Number.parseInt(path.fill.slice(at, at + 2), 16)).join(" ");
        return (
          `<ofd:PathObject ID="${path.id}" Boundary="${formatOFDBox(box)}"${path.ctm ? ` CTM="${formatOFDMatrix(path.ctm)}"` : ""}` +
          `${path.alpha !== undefined ? ` Alpha="${path.alpha}"` : ""} Stroke="false" Fill="true"><ofd:FillColor Value="${rgb}"/>` +
          `<ofd:AbbreviatedData>${formatOFDPath(path.commands)}</ofd:AbbreviatedData></ofd:PathObject>`
        );
      })
      .join("") +
    images
      .map(image => {
        const box = image.boundary;

        if (
          ![box?.x, box?.y, box?.width, box?.height].every(finite) ||
          box.width <= 0 ||
          box.height <= 0 ||
          (image.alpha !== undefined &&
            (!Number.isInteger(image.alpha) || image.alpha < 0 || image.alpha > 255)) ||
          (image.ctm !== undefined &&
            (!Array.isArray(image.ctm) || image.ctm.length !== 6 || !image.ctm.every(finite)))
        ) {
          throw new OFDSourceError("Invalid page template image.");
        }
        // An image is drawn into the unit square, so the default transform stretches it over the boundary (8.4).
        const ctm = image.ctm ?? [box.width, 0, 0, box.height, 0, 0];
        return (
          `<ofd:ImageObject ID="${image.id}" Boundary="${formatOFDBox(box)}" CTM="${formatOFDMatrix(ctm)}"` +
          `${image.alpha !== undefined ? ` Alpha="${image.alpha}"` : ""} ResourceID="${image.resourceId}"/>`
        );
      })
      .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<ofd:Page xmlns:ofd="${ofdNamespace}"><ofd:Content><ofd:Layer ID="${layerId}" Type="${type}">${objects}</ofd:Layer></ofd:Content></ofd:Page>`;
}
