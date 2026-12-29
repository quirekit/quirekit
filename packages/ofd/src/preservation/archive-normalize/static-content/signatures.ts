import { signatureFields } from "./fields";
import { resolveSourceLocation } from "../../archive";
import { sourceChild, sourceChildren } from "../../xml/parse";
import { hasForeignArchiveElements } from "../edits";
import type { OFDArchiveProjection } from "../types";
import { editsFor, parameters } from "./xml";
import { projectStamps } from "./stamps";
import type { StaticPlan } from "./types";

const verificationLabels = { valid: "验签通过", modified: "签后改动", invalid: "签名无效", unverifiable: "无法验证" };

/**
 * A nonempty, opaque SignedValue may be retired. A missing part or ambiguous location cannot
 * establish which files and appearances belong to the signature being removed.
 * @param plan - Original member graph before any removals.
 * @param signature - Fresh verification result matched to its list entry.
 * @param retiring - Check the original file references before removing their descriptors.
 * @returns The unambiguous signed value and optional external seal locations.
 */
function signatureParts(plan: StaticPlan, signature: OFDArchiveProjection["signatures"][number], retiring: boolean) {
  const { signaturePath: path, signedValuePath: value } = signature;
  const description = plan.graph.parts.get(path), root = description?.root;
  const info = root && sourceChild(root, "SignedInfo");
  const location = root && sourceChild(root, "SignedValue");
  const references = info && sourceChild(info, "References");
  const files = references && sourceChildren(references, "Reference");
  if (!description || root?.localName !== "Signature" || hasForeignArchiveElements(root)
    || !info || !sourceChild(info, "Provider")?.attributes.has("ProviderName")
    || !location || location.children.length || !value || !plan.base.entries.get(value)?.length
    || resolveSourceLocation(path, location.text.trim()) !== value || !files?.length
    || files.some(file => !file.attributes.get("FileRef")?.value.trim() || !sourceChild(file, "CheckValue")?.text.trim())
    || sourceChildren(info, "StampAnnot").length !== signature.stamps.length) {
    throw new Error("签名描述、签名值、保护范围或外观引用缺失或无法对应。");
  }
  // Retention re-enters normalization on intermediate snapshots. Its final byte comparison
  // reports the exact protected member affected by a rewrite, including removal of unused files.
  const missing = retiring && description.references.find(edge => !edge.target);
  if (missing) throw new Error(`原签名引用的文件缺失或无法定位：${missing.location}。`);
  const seal = sourceChild(info, "Seal");
  const sealPath = seal && sourceChild(seal, "BaseLoc")?.text.trim();
  const target = sealPath && resolveSourceLocation(path, sealPath);
  if (seal && (!target || !description.references.some(edge => edge.part === "auto" && edge.target === target))) {
    throw new Error("独立印章文件不在该签名的保护范围，无法固化其外观。");
  }
  // A modified body can still have the same stamp. Never give a replacement picture the original identity.
  const directory = path.slice(0, path.lastIndexOf("/") + 1);
  if (signature.stamps.length && signature.changes.some(change => change.path === target
    || change.path === directory + "Appearance.png" || change.path === directory + "Appearance.jpg")) {
    throw new Error("签署外观文件已被改动，无法与签署信息对应。");
  }
  return target ? [value, target] : [value];
}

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
  if (!records || list?.localName !== "Signatures" || records.length !== evidence.signatures.length
    || records.length + sourceChildren(list, "MaxSignId").length !== list.children.length) {
    throw new Error("签名声明与原件验签结果不完整。");
  }
  const ids = new Set<string>();
  removed.add(index);
  for (const [i, record] of records.entries()) {
    const signature = evidence.signatures[i]!;
    const id = record.attributes.get("ID")?.value;
    const path = resolveSourceLocation(index, record.attributes.get("BaseLoc")?.value ?? "");
    const type = record.attributes.get("Type")?.value ?? "Seal";
    if (!id?.trim() || ids.has(id) || removed.has(path) || id !== signature.id || path !== signature.signaturePath
      || documentPath !== signature.documentPath || type !== signature.type) throw new Error("原件签名标识或保护范围无法对应。");
    const clause = evidence.retainSignatures ? "6.13.1" : type === "Seal" ? "6.13.3" : "6.13.2";
    const fields = !evidence.uncheckedReferences?.has(path) && signatureFields(signature, evidence.forAppend);
    if (evidence.retainSignatures && (signature.status !== "valid" || !fields || !signature.signatureAlgorithm)) {
      plan.blockers.push({ path, clause, message: "保留原签名须通过验签并核对完整的签署信息。" });
      continue;
    }
    ids.add(id);
    removed.add(path);
    try {
      if (type === "Seal" && !signature.stamps.length) throw new Error("缺少签章外观位置，无法固化。");
      if (signature.stamps.length && !fields) throw new Error("无法将签署外观与签署人、证书编号、时间和签署时摘要对应。");
      for (const member of signatureParts(plan, signature, !evidence.retainSignatures)) {
        if (removed.has(member) || member === "OFD.xml") throw new Error("多个部件共用签名文件，无法确定归属。");
        removed.add(member);
      }
    } catch (error) {
      plan.blockers.push({ path, clause, message: error instanceof Error ? error.message : "签名文件结构无法核对。" });
      continue;
    }
    // Only a retained annotation needs attributable fields. An unreferenced Sign may lack them.
    if (type === "Sign" && fields) plan.references.set(id, evidence.retainSignatures ? null : {
      parameters: parameters(fields), changed: new Set(signature.changes.map(change => change.path))
    });
    if (evidence.retainSignatures) continue;
    plan.changes.push({ clause, path,
      message: `原件签名 ${id}（${verificationLabels[signature.status]}）。副本已移除签名记录并保留 ${signature.stamps.length} 处签署外观。` });
  }
  if (plan.blockers.length) return;
  for (const [path, part] of graph.parts) {
    if ((part.root?.localName === "Signature" || part.root?.localName === "Signatures") && !removed.has(path)) {
      throw new Error("存在独立签名数据，无法确认与原件的关系。");
    }
  }
  if (graph.references.some(ref => ref.target && removed.has(ref.target) && !removed.has(ref.path)
    && !(ref.path === "OFD.xml" && ref.part === "Signatures" && ref.target === index))) {
    throw new Error("签名文件同时被其他内容引用，不能直接删除。");
  }
  if (evidence.retainSignatures) return;
  for (const path of removed) plan.removed.add(path);
  projectStamps(plan, evidence);
  editsFor(plan, "OFD.xml").push({ start: link.outerStart, end: link.outerEnd, value: "" });
}
