import { resolveSourceLocation } from "../../preservation/archive";
import type { SourceBase } from "../../preservation/model/types";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import { DerReader } from "../der/reader";
import { sameBytes } from "../verification/digests";
import { readSignedValue } from "../verification/signed-value";
import type { OFDSignatureVerification } from "../verification/types";

/**
 * @param entries - Returned package.
 * @param path - Expected XML member.
 * @returns Root element of a required member.
 */
function readRoot(entries: ReadonlyMap<string, Uint8Array>, path: string): SourceElement {
  const bytes = entries.get(path);
  if (!bytes) throw new Error("签回文件缺少文档入口或签名部件。");
  return parseSourceXml(bytes, path).root;
}

/**
 * Compare the document manifest independently of serializer whitespace, attribute
 * order and the new signature list pointer. Never ignore changes in DocInfo.
 * @param root - Package root.
 * @param skip - Exact pointer added by the signer.
 * @returns Ordered element and attribute data.
 */
function manifest(root: SourceElement, skip?: SourceElement): string {
  const nodes = [root];
  const result = [];
  while (nodes.length) {
    const node = nodes.pop()!;
    const children = node.children.filter(child => child !== skip);
    const attributes = [...node.attributes].map(([key, attr]) => [key, attr.value]).sort();
    result.push([
      node.namespace,
      node.localName,
      attributes,
      node.text.trim() ? node.text : "",
      children.length
    ]);
    nodes.push(...children);
  }
  return JSON.stringify(result);
}

/**
 * @param original - Package before upload.
 * @param entries - Signed package.
 * @returns Only new list location, after comparing all other manifest fields.
 */
export function signatureList(original: SourceBase, entries: ReadonlyMap<string, Uint8Array>): string {
  const root = readRoot(entries, "OFD.xml");
  const body = sourceChild(root, "DocBody");
  const link = body && sourceChild(body, "Signatures");
  if (
    !link?.text.trim() ||
    link.children.length ||
    manifest(root, link) !== manifest(original.xml.get("OFD.xml")!.root)
  ) {
    throw new Error("签回文件的文档入口或文档信息发生变化。");
  }
  const path = resolveSourceLocation("OFD.xml", link.text.trim());
  const list = readRoot(entries, path);
  const declarations = sourceChildren(list, "Signature");
  const type = declarations[0]?.attributes.get("Type")?.value;
  if (
    list.namespace !== ofdNamespace ||
    list.localName !== "Signatures" ||
    declarations.length !== 1 ||
    (type !== undefined && type !== "Seal") ||
    sourceChildren(list, "MaxSignId").length > 1 ||
    list.children.some(
      child => child.namespace !== ofdNamespace || !["Signature", "MaxSignId"].includes(child.localName)
    )
  ) {
    throw new Error("签回文件须只包含一项电子签章。");
  }
  return path;
}

/**
 * Checks a separately stored seal against the SESeal inside the signed SES message.
 * @param value - SignedValue.dat of a verified electronic seal.
 * @param separate - Referenced seal file.
 * @returns Whether both carry the same DER seal.
 */
function matchesSeal(value: Uint8Array, separate: Uint8Array): boolean {
  const reader = new DerReader(readSignedValue(value).signer.message);
  const seal = reader.children(reader.root(), 48)[1];
  return !!seal && sameBytes(reader.encoded(seal), separate);
}

/**
 * All original files must remain covered, with no new payload outside the
 * signature. Directory records do not contribute document content.
 * @param original - Unsigned baseline.
 * @param entries - Signed package.
 * @param list - Signature list path.
 * @param signature - Verified signature.
 * @param covered - Paths covered by verified digests.
 */
export function checkMembers(
  original: SourceBase,
  entries: ReadonlyMap<string, Uint8Array>,
  list: string,
  signature: OFDSignatureVerification,
  covered: ReadonlySet<string>
): void {
  const path = signature.signaturePath;
  const value = signature.signedValuePath!;
  const additions = new Set([list, path, value]);
  const xml = readRoot(entries, path);
  const info = sourceChild(xml, "SignedInfo");
  const stamp = info && sourceChild(info, "StampAnnot");
  const refs = info && sourceChild(info, "References");
  // Generic verification can read older namespaces. For accepting an external
  // result, require the verifier and the OFD reader to see the very same fields.
  if (
    xml.namespace !== ofdNamespace ||
    !info ||
    !stamp ||
    !refs ||
    stamp.attributes.has("Clip") ||
    !sourceChild(xml, "SignedValue") ||
    [xml, info, refs, ...refs.children].some(parent =>
      parent.children.some(child => child.namespace !== ofdNamespace)
    )
  ) {
    throw new Error("签回文件包含不受支持的章位或签名结构。");
  }
  const seal = sourceChild(info, "Seal");
  if (seal) {
    const location = sourceChild(seal, "BaseLoc")?.text.trim();
    const sealPath = location && resolveSourceLocation(path, location);
    const separate = sealPath && entries.get(sealPath);
    if (!sealPath || !separate || !matchesSeal(entries.get(value)!, separate)) {
      throw new Error("签回文件的独立印章与签名值不一致。");
    }
    additions.add(sealPath);
  }
  if (covered.has(list) || additions.size !== (seal ? 4 : 3)) {
    throw new Error("签回文件的签名列表不允许继续签署或部件路径冲突。");
  }
  for (const [name, bytes] of original.entries) {
    if (name.endsWith("/")) continue;
    const current = entries.get(name);
    if (
      !current ||
      additions.has(name) ||
      !covered.has(name) ||
      (name !== "OFD.xml" && !sameBytes(bytes, current))
    ) {
      throw new Error("签回文件更改了原有内容或未完整保护原件。");
    }
  }
  for (const name of entries.keys()) {
    if (!name.endsWith("/") && !original.entries.has(name) && !additions.has(name)) {
      throw new Error("签回文件新增了无关内容。");
    }
  }
}
