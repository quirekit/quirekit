import { resolveSourceLocation } from "../../preservation/archive";
import { parseSourceXml } from "../../preservation/xml/parse";
import type { SourceElement } from "../../preservation/xml/types";
import type { OFDSignatureEntrySource, OFDSignatureStamp } from "./types";

/** Signature registered in a document's signature list. */
export interface SignatureDeclaration {
  /** List ID. */
  readonly id: string;
  /** Declared type, defaulting to Seal. */
  readonly type: "Seal" | "Sign";
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Resolved index that declared this signature. */
  readonly listPath?: string;
  /** Signature description entry; empty when the location is invalid. */
  readonly signaturePath: string;
  /** Problem found while resolving the declaration. */
  readonly error?: string;
  /** ID of the signature this one is based on (GM/T 0099 B.2 `Relative`). */
  readonly relative?: string;
}

/** Parsed signature description. */
export interface SignatureDescription {
  /** Exact description bytes, which the signed value protects. */
  readonly bytes: Uint8Array;
  /** Digest method of the protected file list; the schema default is MD5. */
  readonly checkMethod: string;
  /** Protected files with their recorded base64 digests. */
  readonly references: readonly { readonly path: string; readonly value: string }[];
  /** Signed value entry. */
  readonly signedValuePath: string;
  /** Declared signature method. */
  readonly signatureMethod?: string;
  /** Declared signing time. */
  readonly signedAt?: string;
  /** Page appearances. */
  readonly stamps: readonly OFDSignatureStamp[];
}

/**
 * Selects children by local name in any namespace: verification only reads, and producers that declare an older
 * namespace still need their signatures checked.
 * @param parent - Element.
 * @param name - Local name.
 * @returns Matching children in order.
 */
function sourceChildren(parent: SourceElement, name: string): SourceElement[] {
  return parent.children.filter(child => child.localName === name);
}

/**
 * @param parent - Element.
 * @param name - Local name.
 * @returns First matching child.
 */
function sourceChild(parent: SourceElement, name: string): SourceElement | undefined {
  return parent.children.find(child => child.localName === name);
}

/**
 * @param source - Package.
 * @param path - Entry.
 * @returns Parsed root; absent or malformed entries throw.
 */
function load(
  source: OFDSignatureEntrySource,
  path: string
): { readonly bytes: Uint8Array; readonly root: SourceElement } {
  const bytes = source.readEntry(path);
  if (!bytes) {
    throw new Error(`缺少文件 ${path}。`);
  }
  return { bytes, root: parseSourceXml(bytes, path).root };
}

/**
 * Lists the signatures of every document body, in declaration order.
 * @param source - Package.
 * @returns Declarations; one that cannot be resolved carries its error instead of failing the list.
 */
export function readSignatureDeclarations(source: OFDSignatureEntrySource): SignatureDeclaration[] {
  const declarations: SignatureDeclaration[] = [];
  for (const body of sourceChildren(load(source, "OFD.xml").root, "DocBody")) {
    const location = sourceChild(body, "Signatures")?.text.trim();
    const root = sourceChild(body, "DocRoot")?.text.trim();

    if (!location || !root) {
      continue;
    }

    const documentPath = resolveSourceLocation("OFD.xml", root);
    const listPath = resolveSourceLocation("OFD.xml", location);
    let entries: SourceElement[];

    try {
      const list = load(source, listPath).root;
      if (list.localName !== "Signatures") {
        throw new Error(`签名列表 ${listPath} 的根节点无效。`);
      }

      entries = sourceChildren(list, "Signature");

      if (entries.length > 256) {
        throw new Error("签名数量超过验签上限。");
      }
    } catch (error) {
      declarations.push({
        id: "",
        type: "Seal",
        documentPath,
        signaturePath: listPath,
        error: error instanceof Error ? error.message : "签名列表无法读取。"
      });
      continue;
    }
    for (const entry of entries) {
      const id = entry.attributes.get("ID")?.value ?? "";
      const type = entry.attributes.get("Type")?.value === "Sign" ? "Sign" : "Seal";
      const relative = entry.attributes.get("Relative")?.value.trim();

      try {
        declarations.push({
          id,
          type,
          documentPath,
          listPath,
          signaturePath: resolveSourceLocation(
            listPath,
            entry.attributes.get("BaseLoc")?.value ?? ""
          ),
          ...(relative ? { relative } : {})
        });
      } catch {
        declarations.push({
          id,
          type,
          documentPath,
          signaturePath: "",
          error: "签名描述文件的位置无效。"
        });
      }
    }
  }
  return declarations;
}

/**
 * Reads one signature description by element name; producers do not always follow the schema's child order.
 * @param source - Package.
 * @param path - Description entry.
 * @returns Parsed description.
 */
export function readSignatureDescription(
  source: OFDSignatureEntrySource,
  path: string
): SignatureDescription {
  const { bytes, root } = load(source, path);
  const info = sourceChild(root, "SignedInfo");
  const references = info && sourceChild(info, "References");
  const value = sourceChild(root, "SignedValue")?.text.trim();

  if (root.localName !== "Signature" || !info || !references || !value) {
    throw new Error("签名描述文件缺少签名信息、保护范围或签名值位置。");
  }

  const list = sourceChildren(references, "Reference");

  if (!list.length || list.length > 100_000) {
    throw new Error("签名保护范围为空或超过上限。");
  }

  const text = (name: string): string | undefined =>
    sourceChild(info, name)?.text.trim() || undefined;
  const signatureMethod = text("SignatureMethod");
  const signedAt = text("SignatureDateTime");
  return Object.freeze({
    bytes,
    signedValuePath: resolveSourceLocation(path, value),
    checkMethod: references.attributes.get("CheckMethod")?.value.trim() || "MD5",
    references: list.map(reference => ({
      path: resolveSourceLocation(path, reference.attributes.get("FileRef")?.value.trim() ?? ""),
      value: sourceChild(reference, "CheckValue")?.text.replace(/\s+/gu, "") ?? ""
    })),
    ...(signatureMethod ? { signatureMethod } : {}),
    ...(signedAt ? { signedAt } : {}),
    stamps: sourceChildren(info, "StampAnnot").map(stamp =>
      Object.freeze({
        id: stamp.attributes.get("ID")?.value ?? "",
        pageRef: stamp.attributes.get("PageRef")?.value ?? "",
        boundary: stamp.attributes.get("Boundary")?.value ?? ""
      })
    )
  });
}
