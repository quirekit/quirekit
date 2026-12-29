import { readSealPicture } from "../../../../scene/signatures/picture";
import type { OFDSceneGroup } from "../../../../scene/types";
import { readSourceArchive, resolveSourceLocation } from "../../../archive";
import { readSourceBase } from "../../../model/read";
import { sourceResources } from "../../../resources/read";
import { sourceChild } from "../../../xml/parse";
import type { SourceElement } from "../../../xml/types";
import { hasForeignArchiveElements } from "../../edits";
import type { StaticPlan } from "../types";

/**
 * Resolve the producer's paint evidence inside the seal. A preview may have recovered a missing
 * space as byte RGB, or approximated a calibrated colour. Neither is a basis for changing ink.
 * @param plan - Signed entry graph belonging to the current document.
 * @param signature - Signature description path, never a document-local signature number.
 * @returns Font declarations keyed by the same asset and resource scope as the original scene.
 */
export function inspectStampSource(plan: StaticPlan, signature: string): ReadonlyMap<string, SourceElement> {
  const root = plan.graph.parts.get(signature)?.root;
  const info = root && sourceChild(root, "SignedInfo");
  if (!root || !info) throw new Error("无法关联章图与签名描述。");
  const seal = sourceChild(info, "Seal");
  const explicit = seal && sourceChild(seal, "BaseLoc")?.text.trim();
  const path = resolveSourceLocation(signature, explicit || sourceChild(root, "SignedValue")?.text.trim() || "");
  const bytes = plan.base.entries.get(path);
  if (!bytes) throw new Error("原签章外观数据缺失。");
  const picture = readSealPicture(bytes, !!explicit);
  if (picture.format !== "ofd") throw new Error("签章外观与签名中的章图格式不符。");
  const nested = readSourceBase(picture.data, readSourceArchive(picture.data, {
    maxArchiveBytes: 8 * 1024 * 1024, maxEntryBytes: 8 * 1024 * 1024, maxTotalEntryBytes: 32 * 1024 * 1024, maxEntries: 256
  }));
  const page = nested.pages[0], entry = page && nested.pageObjects.get(page.path)?.[0];
  if (!entry || !page || nested.pages.length !== 1 || nested.signatureStatus !== "absent") {
    throw new Error("嵌套 OFD 章图缺少可核验的独立单页。");
  }
  const resources = sourceResources(nested, entry);
  const document = nested.xml.get(page.documentPath)!.root, common = sourceChild(document, "CommonData")!;
  const pageRoot = nested.xml.get(page.path)!.root;
  if (hasForeignArchiveElements(pageRoot) || hasForeignArchiveElements(document)
    || sourceChild(document, "Extensions") || sourceChild(document, "Annotations") || sourceChild(pageRoot, "Template")) {
    throw new Error("嵌套 OFD 章图含未核验的扩展、注释或模板。");
  }

  const pending = [pageRoot], fonts = new Map<string, SourceElement>();
  for (const [id, resource] of resources) {
    if (resource.node.localName === "Font") fonts.set(JSON.stringify([path, resource.path + "#" + id]), resource.node);
    if (resource.node.localName === "DrawParam") pending.push(resource.node);
  }
  const used = new Set<string>(), defaultId = sourceChild(common, "DefaultCS")?.text.trim();
  if (defaultId !== undefined) used.add(defaultId);
  for (const node of pending) {
    if (node.attributes.has("BlendMode")) throw new Error("嵌套 OFD 章图含不能精确保留的混合绘制效果。");
    const id = node.attributes.get("ColorSpace")?.value;
    if (id !== undefined) used.add(id);
    for (const child of node.children) pending.push(child);
  }
  for (const ref of used) {
    if (!/^\+?\d+$/u.test(ref)) throw new Error("嵌套 OFD 章图的颜色空间标识无效。");
    const node = resources.get(String(Number(ref)))?.node;
    if (node?.localName === "Font") throw new Error(`章图的颜色空间引用 ${ref} 指向字型，请核对原章图资源。`);
    if (node?.localName !== "ColorSpace") throw new Error(`章图的颜色空间引用 ${ref} 找不到对应的颜色空间。`);
    if (node.attributes.get("Type")?.value !== "RGB"
      || Number(node.attributes.get("BitsPerComponent")?.value ?? 8) !== 8 || node.attributes.has("Profile")) {
      throw new Error(`章图的颜色空间 ${ref} 暂不能无损转换为 8 位 RGB。`);
    }
  }
  return fonts;
}

/**
 * Distinguish missing host fonts from any other recovery in the same embedded appearance.
 * @param group - Isolated original stamp scene.
 * @param defer - The caller will resolve missing faces before checking glyphs and subsetting.
 * @param onlyFonts - No non-font diagnostic was observed for the page.
 * @param inspect - Cached resource inspection for this exact signature.
 * @returns Declarations whose source and paint were checked.
 */
export function requireStampEvidence(group: OFDSceneGroup, defer: boolean, onlyFonts: boolean,
  inspect: () => ReadonlyMap<string, SourceElement>): ReadonlyMap<string, SourceElement> {
  const missing = new Set(group.children.flatMap(child =>
    child.kind === "text" && !child.font.data ? [child.font.name] : []));
  const fonts = missing.size ? `嵌套 OFD 章图缺少嵌入字体“${[...missing].join("、")}”，需要可核验的同名字库。` : "";
  let declarations: ReadonlyMap<string, SourceElement>;
  try {
    declarations = inspect();
  } catch (error) {
    throw new Error(fonts + (error instanceof Error ? error.message : "无法核验章图资源。"));
  }
  if (missing.size && !defer) throw new Error(fonts);
  if (!group.children.length || (group.stamp?.appearanceHasDiagnostics && !(missing.size && onlyFonts))) {
    throw new Error("嵌套 OFD 章图含不能完整核验的绘制效果。");
  }
  return declarations;
}
