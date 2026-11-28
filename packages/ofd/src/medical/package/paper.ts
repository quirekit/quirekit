import { medicalImageFindings } from "./images";
import { indexMedicalPaper } from "./indexing";
import { attachMedicalMedia } from "./media";
import { assertOFDPackage } from "../../verification/verify";
import { medicalFontFindings, registerMedicalFonts } from "./resources";
import { readSourceArchive, resolveSourceLocation } from "../../preservation/archive";
import { OFDSourceDocument } from "../../preservation/source";
import { applySourceEdits } from "../../preservation/xml/edits";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../../preservation/xml/parse";
import type { SourceEdit } from "../../preservation/xml/types";
import { ofdXmlElement as el, renderOFDXmlDocument } from "../../xml";
import type { OFDMedicalIssueInput } from "../types";
import { copyMedicalIdentity, medicalDigest, medicalRoot, medicalText } from "./identity";
import { medicalAnnotations, medicalAttachments, medicalDocument, packMedical } from "./layout";

const utf8 = new TextEncoder();
/** Numeric IDs reserved before signing so addenda can be placed without rewriting the signed Document. */
export const noteCapacity = 65536;

/**
 * @param input - Fixed ordinary paper, institution metadata and explicit attachments.
 * @returns A private candidate whose resources and identifiers are final before the first signature.
 */
export function prepareMedicalPaper(input: OFDMedicalIssueInput): Uint8Array {
  const identity = copyMedicalIdentity(input.identity);
  const source = OFDSourceDocument.open(input.paper);
  assertOFDPackage(input.paper);
  const entries = readSourceArchive(input.paper, {});
  const root = parseSourceXml(entries.get("OFD.xml")!, "OFD.xml").root;
  const bodies = sourceChildren(root, "DocBody");
  if (
    source.documentType !== "OFD" ||
    bodies.length !== 1 ||
    source.pages[0]?.documentPath !== medicalDocument ||
    source.signatureLocked ||
    !source.permissions(medicalDocument).export ||
    !source.permissions(medicalDocument).signature ||
    !source.permissions(medicalDocument).annot ||
    bodies[0]!.children.some((child) => !["DocInfo", "DocRoot"].includes(child.localName))
  ) {
    throw new Error("须提供可导出和签署的单文档普通 OFD 版面，保留已签原件。");
  }
  const problems = [...medicalFontFindings(source), ...medicalImageFindings(entries)];
  if (problems.length) throw new Error(problems.join("\n"));
  const document = parseSourceXml(entries.get(medicalDocument)!, medicalDocument);
  const allowed = ["CommonData", "Pages", "Outlines", "Permissions", "Actions", "VPreferences", "Bookmarks"];
  if (document.root.children.some((child) => child.namespace !== ofdNamespace || !allowed.includes(child.localName))) {
    throw new Error("请先处置源文件中的附件、标引、加注、签名或扩展，再提交已确认版面。");
  }
  const sourceFiles = input.attachments ?? [];
  const common = sourceChild(document.root, "CommonData"),
    maximum = common && sourceChild(common, "MaxUnitID");
  let base = Number(maximum?.text);
  if (!maximum || !Number.isSafeInteger(base) || base < 1 || base + sourceFiles.length + noteCapacity > 0x7fffffff)
    throw new Error("病历单元标识上限无效。");

  // Copy only reachable paper and resource parts. Unregistered files may carry clinical or historical data.
  const keep = new Map<string, Uint8Array>();
  const paperPaths = new Set(source.pages.map((page) => page.path));
  for (const declaration of common!.children) {
    if (declaration.localName === "TemplatePage")
      paperPaths.add(resolveSourceLocation(medicalDocument, declaration.attributes.get("BaseLoc")!.value));
  }
  const resources = new Set<string>();
  for (const tag of ["PublicRes", "DocumentRes"]) {
    for (const resource of sourceChildren(common!, tag))
      resources.add(resolveSourceLocation(medicalDocument, resource.text.trim()));
  }
  for (const path of paperPaths) {
    const bytes = entries.get(path);
    if (!bytes) throw new Error("缺少版面文件：" + path);
    keep.set(path, bytes);
    const page = parseSourceXml(bytes, path).root;
    for (const resource of sourceChildren(page, "PageRes"))
      resources.add(resolveSourceLocation(path, resource.text.trim()));
  }
  for (const path of resources) {
    const bytes = entries.get(path);
    if (!bytes) throw new Error("缺少资源清单：" + path);
    const root = parseSourceXml(bytes, path).root;
    const dir = root.attributes.get("BaseLoc")?.value ?? "";
    keep.set(path, bytes);
    const stack = [root];
    while (stack.length) {
      const node = stack.pop()!;
      stack.push(...node.children);
      if (!["FontFile", "MediaFile", "Profile"].includes(node.localName) || !node.text.trim()) continue;
      const local = node.text.trim();
      const target = resolveSourceLocation(path, local.startsWith("/") || !dir ? local : dir + "/" + local);
      const data = entries.get(target);
      if (!data?.length) throw new Error("缺少嵌入资源：" + target);
      keep.set(target, data);
    }
  }
  for (const path of entries.keys()) {
    if (!path.endsWith("/") && path !== "OFD.xml" && path !== medicalDocument && !keep.has(path))
      throw new Error("存在尚未处置的源部件：" + path);
  }

  const edits: SourceEdit[] = [];
  base = registerMedicalFonts(keep, common!, edits, base);
  const admission = attachMedicalMedia(source, keep, input.media ?? [], identity, sourceFiles, base);
  const files = admission.attachments;
  base = admission.maximum;
  if (base + files.length + noteCapacity > 0x7fffffff) throw new Error("病历单元标识超限。");
  const names = new Set<string>();
  const attachments = files.map((file, index) => {
    if (
      !medicalText(file.name) ||
      /[\\/]/u.test(file.name) ||
      ["..", "."].includes(file.name) ||
      names.has(file.name) ||
      !/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/iu.test(file.mediaType) ||
      !file.bytes?.length
    )
      throw new Error("病历附件需要唯一名称、有效格式和非空内容。");
    names.add(file.name);
    // Use a generated internal name; a user-visible name never determines the package path.
    const suffix = /\.[a-z0-9]{1,12}$/iu.exec(file.name)?.[0] ?? ".dat";
    const name = "File_" + index + suffix;
    keep.set("Doc_0/Attachs/" + name, new Uint8Array(file.bytes));
    return el(
      "ofd:Attachment",
      { ID: base + index + 1, Name: file.name, Format: file.mediaType, Visible: true, Size: file.bytes.length / 1024 },
      [el("ofd:FileLoc", {}, [name])]
    );
  });
  if (attachments.length)
    keep.set(
      medicalAttachments,
      utf8.encode(renderOFDXmlDocument(el("ofd:Attachments", { "xmlns:ofd": ofdNamespace }, attachments)))
    );
  keep.set(medicalAnnotations, utf8.encode(renderOFDXmlDocument(el("ofd:Annotations", { "xmlns:ofd": ofdNamespace }))));
  const indexed = indexMedicalPaper(source, keep, identity);
  const prefix = document.root.name.includes(":") ? document.root.name.split(":")[0] + ":" : "";
  edits.push(
    { start: maximum.contentAt, end: maximum.closeAt, value: String(base + files.length + noteCapacity) },
    {
      start: document.root.closeAt,
      end: document.root.closeAt,
      value:
        "<" +
        prefix +
        "Annotations>Annots/Annotations.xml</" +
        prefix +
        "Annotations>" +
        (indexed ? "<" + prefix + "CustomTags>Tags/CustomTags.xml</" + prefix + "CustomTags>" : "") +
        (files.length ? "<" + prefix + "Attachments>Attachs/Attachments.xml</" + prefix + "Attachments>" : "")
    }
  );
  keep.set(medicalDocument, utf8.encode(applySourceEdits(document.text, edits)));
  const fileId = medicalDigest(
    utf8.encode(JSON.stringify([identity, medicalDigest(input.paper), files.map((file) => medicalDigest(file.bytes))]))
  ).slice(0, 32);
  keep.set("OFD.xml", utf8.encode(medicalRoot(identity, fileId)));
  return packMedical(keep);
}
