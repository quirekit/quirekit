import { signatureFields } from "./fields";
import { resolveSourceLocation } from "../../archive";
import { sourceChild, sourceChildren } from "../../xml/parse";
import type { OFDArchiveProjection } from "../types";
import { editsFor, parameters } from "./xml";
import { projectStamps } from "./stamps";
import type { StaticPlan } from "./types";

/**
 * Matches every declaration in order before detaching anything. Disconnected or shared security parts
 * must not be attributed to a different signature or silently retained in the new package.
 * @param plan - Private candidate and original graph.
 * @param evidence - Fresh verification and page appearances of the same snapshot.
 */
export function projectSignatures(plan: StaticPlan, evidence: OFDArchiveProjection): void {
  const { base, graph, documentPath } = plan;
  const removed = new Set<string>();
  const body = sourceChild(base.xml.get("OFD.xml")!.root, "DocBody")!;
  const links = sourceChildren(body, "Signatures");
  if (!links.length && !evidence.signatures.length) return;
  const link = links[0];
  if (links.length !== 1 || !link || !evidence.signatures.length) throw new Error("无法核对原件签名列表。");
  const index = resolveSourceLocation("OFD.xml", link.text.trim());
  const list = graph.parts.get(index)?.root;
  const records = list && sourceChildren(list, "Signature");
  if (!records || records.length !== evidence.signatures.length || records.length + sourceChildren(list!, "MaxSignId").length !== list!.children.length) {
    throw new Error("签名声明与原件验签结果不完整。");
  }
  const ids = new Set<string>();
  removed.add(index);
  for (const [i, record] of records.entries()) {
    const signature = evidence.signatures[i]!;
    const id = record.attributes.get("ID")?.value;
    const path = resolveSourceLocation(index, record.attributes.get("BaseLoc")?.value ?? "");
    const type = record.attributes.get("Type")?.value ?? "Seal";
    if (!id || ids.has(id) || removed.has(path) || id !== signature.id || path !== signature.signaturePath
      || documentPath !== signature.documentPath || type !== signature.type) throw new Error("原件签名标识或保护范围无法对应。");
    if (signature.status !== "valid" || !signature.signedValuePath || !signature.signer?.subject || !signature.signer.serialNumber
      || !signature.signedAt || !signature.signedDigest?.hex || !signature.signatureAlgorithm) {
      const reason = signature.reason ?? "原签名未通过验证或缺少签署人、时间、证书及签署时摘要。";
      plan.blockers.push({ path, clause: "6.13", message: `无法核实转换前的原件签名。${reason}` });
      continue;
    }
    if (type === "Seal" && !signature.stamps.length) throw new Error("缺少签章外观位置，无法固化。");
    ids.add(id);
    removed.add(path);
    removed.add(signature.signedValuePath);
    const description = graph.parts.get(path);
    const info = description?.root && sourceChild(description.root, "SignedInfo");
    const seal = info && sourceChild(info, "Seal");
    const sealPath = seal && sourceChild(seal, "BaseLoc")?.text.trim();
    if (sealPath) {
      const target = resolveSourceLocation(path, sealPath);
      // The scene reader prefers the standalone seal when present. Its bytes must be bound to this
      // signature as well, otherwise a replacement picture could be archived under a verified name.
      if (!description?.references.some(edge => edge.part === "auto" && edge.target === target)) {
        throw new Error("独立印章文件不在该签名的保护范围，无法固化其外观。");
      }
      removed.add(target);
    }
    // A retained reference is valid, but needs no historical parameters.
    if (evidence.retainSignatures) {
      if (type === "Sign") plan.references.set(id, "");
      continue;
    }
    if (type === "Sign") plan.references.set(id, parameters(signatureFields(signature)));
    plan.changes.push({ clause: type === "Seal" ? "6.13.3" : "6.13.2", path,
      message: `原件签名 ${id} 的签署属性已记录，归档副本移除签名记录，保留 ${signature.stamps.length} 处签署外观。请留存带签原件。` });
  }
  if (plan.blockers.length) return;
  for (const [path, part] of graph.parts) {
    if ((part.root?.localName === "Signature" || part.root?.localName === "Signatures") && !removed.has(path)) {
      throw new Error("存在独立签名数据，无法确认与原件的关系。");
    }
  }
  if (graph.references.some(ref => ref.target && removed.has(ref.target) && !removed.has(ref.path) && ref.path !== "OFD.xml")) {
    throw new Error("签名文件同时被其他内容引用，不能直接删除。");
  }
  if (evidence.retainSignatures) return;
  for (const path of removed) plan.removed.add(path);
  projectStamps(plan, evidence);
  editsFor(plan, "OFD.xml").push({ start: link.outerStart, end: link.outerEnd, value: "" });
}
