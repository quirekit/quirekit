import type { OFDSourceDocument } from "../../preservation/source";
import { parseSourceXml, sourceChild, ofdNamespace } from "../../preservation/xml/parse";
import { applySourceEdits } from "../../preservation/xml/edits";
import { ofdXmlElement as e, renderOFDXmlDocument } from "../../xml";
import type { OFDMedicalAttachment, OFDMedicalMedia, OFDMedicalIdentity } from "../types";
import { medicalDigest, medicalInstant, medicalText } from "./identity";

const encoder = new TextEncoder();

/**
 * Appends independently addressable attachment records and native page actions before the package is sealed.
 * @param source - Fixed source paper, used to resolve signed page positions.
 * @param entries - Private paper entries.
 * @param media - Clinically associated material selected for this delivery.
 * @param identity - Confirmed encounter.
 * @param original - Already admitted attachments.
 * @param maximum - Highest numeric ID already in use.
 * @returns Combined attachment list and next highest graphic ID.
 */
export function attachMedicalMedia(
  source: OFDSourceDocument,
  entries: Map<string, Uint8Array>,
  media: readonly OFDMedicalMedia[],
  identity: OFDMedicalIdentity,
  original: readonly OFDMedicalAttachment[],
  maximum: number
) {
  const attachments = [...original];
  if (!media.length) return { attachments, maximum };
  const records = [],
    targets = [],
    ids = new Set<string>();
  // Each material gets its own hit area and layer; the visible paper stays intact even if PACS is offline.
  const attachmentBase = maximum + media.length * 2;
  for (const item of media) {
    if (
      !medicalText(item.studyId) ||
      ids.has(item.studyId) ||
      item.patientId !== identity.patientId ||
      item.encounterId !== identity.encounterId ||
      !medicalText(item.bodyPart) ||
      !medicalInstant(item.examinedAt) ||
      !medicalText(item.name) ||
      !medicalText(item.mediaType)
    )
      throw new Error("影像关联缺少唯一检查号、检查部位、时间或匹配的患者就诊。");
    ids.add(item.studyId);
    const page = source.pages[item.pageIndex],
      box = item.boundary,
      area = page && source.getPageArea(page.path)?.physicalBox;
    if (
      !Number.isInteger(item.pageIndex) ||
      !page ||
      !area ||
      !box ||
      ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
      box.width <= 0 ||
      box.height <= 0 ||
      box.x < area.x ||
      box.y < area.y ||
      box.x + box.width > area.x + area.width ||
      box.y + box.height > area.y + area.height
    )
      throw new Error("影像跳转位置必须位于指定病历页面。");
    let action, target;
    if (item.target.kind === "embedded") {
      attachments.push({ name: item.name, mediaType: item.mediaType, bytes: item.target.bytes });
      target = { kind: "embedded", name: item.name, sm3: medicalDigest(item.target.bytes) };
      action = e("ofd:GotoA", { AttachID: attachmentBase + attachments.length, NewWindow: true });
    } else if (item.target.kind === "external") {
      const url = new URL(item.target.url);
      if (url.protocol !== "https:" || url.username || url.password)
        throw new Error("外部影像需要医院提供的 HTTPS 调阅地址。");
      target = { kind: "external", url: url.href };
      action = e("ofd:URI", { URI: url.href });
    } else throw new Error("未知的影像接入方式。");
    const { width, height } = box;
    const layer = e("ofd:Layer", { "xmlns:ofd": ofdNamespace, ID: ++maximum, Type: "Foreground" }, [
      e(
        "ofd:PathObject",
        { ID: ++maximum, Boundary: [box.x, box.y, width, height].join(" "), Alpha: 0, Fill: true, Stroke: false },
        [
          e("ofd:Actions", {}, [e("ofd:Action", { Event: "CLICK" }, [action])]),
          e("ofd:AbbreviatedData", {}, ["M 0 0 L " + width + " 0 L " + width + " " + height + " L 0 " + height + " C"])
        ]
      )
    ]);
    targets.push({ page: page.path, layer });
    const { target: unused, ...association } = item;
    records.push({ ...association, target });
  }
  for (const { page, layer } of targets) {
    const xml = parseSourceXml(entries.get(page)!, page),
      content = sourceChild(xml.root, "Content");
    if (!content || content.selfClosing) throw new Error("影像链接需要已有页面内容。");
    const markup = renderOFDXmlDocument(layer).replace(/^<\?xml[^>]*>\s*/u, "");
    entries.set(
      page,
      encoder.encode(applySourceEdits(xml.text, [{ start: content.closeAt, end: content.closeAt, value: markup }]))
    );
  }
  attachments.push({
    name: "MedicalMedia.json",
    mediaType: "application/json",
    bytes: encoder.encode(JSON.stringify({ version: 1, identity, records }))
  });
  return { attachments, maximum };
}
