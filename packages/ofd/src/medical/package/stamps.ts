import { OFDSourceDocument } from "../../preservation/source";
import type { OFDSealPlacementStamp } from "../../security/placement/types";
import type { OFDMedicalIdentity, OFDMedicalSigningService } from "../types";
import { medicalDocument } from "./layout";

/**
 * Resolves host-authorized visible stamps against the frozen physical revision before any signing call.
 * @param bytes - Private candidate.
 * @param identity - Selected clinical revision.
 * @param service - Institutional seal and placement settings.
 * @returns Native StampAnnot locations in millimetres.
 */
export function medicalSealPlacements(
  bytes: Uint8Array,
  identity: OFDMedicalIdentity,
  service: OFDMedicalSigningService
): OFDSealPlacementStamp[] {
  if (!service.placeSeal) return [];
  if (!service.seal) throw new Error("版面盖章需要机构电子印章。");
  const source = OFDSourceDocument.open(bytes);
  const pages = source.pages.map((page) => ({ pageId: page.id, area: source.getPageArea(page.path)!.physicalBox }));
  const bounds = new Map(pages.map((p) => [p.pageId, { ...p.area }]));
  return service.placeSeal(identity, pages).map(({ pageId, boundary }) => {
    const area = bounds.get(pageId),
      { x, y, width, height } = boundary;
    if (
      !area ||
      ![x, y, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0 ||
      x < area.x ||
      y < area.y ||
      x + width > area.x + area.width ||
      y + height > area.y + area.height
    )
      throw new Error("印章位置必须在选定的原页内。");
    return { document: medicalDocument, pageRef: pageId, boundary: [x, y, width, height].join(" ") };
  });
}
