import type { OFDSceneImage } from "../../../scene/types";
import { formatOFDBox, formatOFDNumber } from "../../../writer/format";
import { ofdNamespace, sourceChild } from "../../xml/parse";
import type { OFDArchiveProjection } from "../types";
import { signatureFields } from "./fields";
import { vectorStampContent } from "./vector-stamp/project";
import { StampResources } from "./vector-stamp/resources";
import { addAnnotation, allocate, editsFor, insertLocation, newPath } from "./xml";
import type { StaticPlan } from "./types";

/**
 * Intersects a StampAnnot's local clip with its frame. The visible box moves to the annotation and the
 * image matrix still maps the entire unit image into the uncut frame, including for a seam stamp.
 * @param image - Protected raster on its physical page.
 * @returns Page box, local drawing box and unit-image transform.
 */
function placement(image: OFDSceneImage) {
  const { x, y, width, height } = image.boundary;
  const clip = image.clips[0]?.areas[0]?.boundary ?? { x: 0, y: 0, width, height };
  const left = Math.max(0, clip.x), top = Math.max(0, clip.y);
  const w = Math.min(width, clip.x + clip.width) - left, h = Math.min(height, clip.y + clip.height) - top;
  if (!(w > 0 && h > 0)) throw new Error("签章可见范围为空。");
  return {
    frame: formatOFDBox({ x: x + left, y: y + top, width: w, height: h }),
    local: formatOFDBox({ x: 0, y: 0, width: w, height: h }),
    matrix: [width, 0, 0, height, -left, -top].map(formatOFDNumber).join(" ")
  };
}

/** @param plan - Independent candidate. @param evidence - Verified original and its rendered placements. */
export function projectStamps(plan: StaticPlan, evidence: OFDArchiveProjection): void {
  const pages = new Map(plan.base.pages.map(page => [page.path, page.id]));
  const resources: string[] = [];
  const vectorResources = new StampResources(plan, evidence);
  const assets = new Map<Uint8Array, number>();
  const seen = new Set<string>();
  for (const page of evidence.signedScene?.pages ?? []) {
    for (const image of page.graphics) {
      if (!image.stamp) continue;
      const { signaturePath, id } = image.stamp;
      const signature = evidence.signatures.find(item => item.signaturePath === signaturePath);
      const pageId = pages.get(page.path);
      const stamp = signature?.stamps.find(item => item.id === id && item.pageRef === pageId);
      const key = JSON.stringify([signaturePath, id]);
      if (!signature || !pageId || !stamp || !id || seen.has(key)) {
        throw new Error("签章标识与页面位置无法唯一对应。");
      }
      const fields = signatureFields(signature, evidence.forAppend);
      if (!fields) throw new Error("签署外观缺少可关联的签署人、证书编号、签署时间或签署时摘要。");
      seen.add(key);
      if (image.kind === "group") {
        try {
          const { content, frame } = vectorStampContent(plan, image, page.path, vectorResources);
          addAnnotation(plan, pageId, "Stamp", new Date().toISOString().slice(0, 10), frame, fields, content);
        } catch (error) {
          plan.blockers.push({ clause: "6.13.3", path: signaturePath,
            message: error instanceof Error ? error.message : "无法完整还原签章外观。" });
          return;
        }
        continue;
      }
      if (image.kind !== "image") throw new Error("无法完整还原签章外观。");
      let resource = assets.get(image.data);
      if (!resource) {
        resource = allocate(plan);
        assets.set(image.data, resource);
        const png = image.mime === "image/png";
        const name = `Stamp-${resource}.${png ? "png" : "jpg"}`;
        plan.writes.set(newPath(plan, `ArchiveRes/${name}`), image.data.slice());
        resources.push(`<ofd:MultiMedia ID="${resource}" Type="Image" Format="${png ? "PNG" : "JPEG"}">` +
          `<ofd:MediaFile>${name}</ofd:MediaFile></ofd:MultiMedia>`);
      }
      const { frame, local, matrix } = placement(image);
      // LastModDate dates this new annotation. The original signing time stays verbatim in the parameters.
      addAnnotation(plan, pageId, "Stamp", new Date().toISOString().slice(0, 10),
        frame, fields, `<ofd:ImageObject ID="${allocate(plan)}" ResourceID="${resource}" Boundary="${local}" CTM="${matrix}"/>`);
    }
  }
  if (seen.size !== evidence.signatures.reduce((sum, item) => sum + item.stamps.length, 0)) {
    throw new Error("无法完整还原所有签署外观，请检查印章图像和页面引用。");
  }
  vectorResources.write();
  if (!resources.length) return;
  const path = newPath(plan, "ArchiveStamps.xml");
  plan.writes.set(path, new TextEncoder().encode(`<ofd:Res xmlns:ofd="${ofdNamespace}" BaseLoc="ArchiveRes">` +
    `<ofd:MultiMedias>${resources.join("")}</ofd:MultiMedias></ofd:Res>`));
  const common = sourceChild(plan.base.xml.get(plan.documentPath)!.root, "CommonData")!;
  editsFor(plan, plan.documentPath).push(insertLocation(common, ["TemplatePage", "DefaultCS"], "DocumentRes", path));
}
