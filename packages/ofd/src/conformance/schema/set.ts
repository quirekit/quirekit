import { compileXsdSchema } from "../xsd/compile";
import type { XsdAttribute, XsdAttributeProjection, XsdSchema } from "../xsd/types";
import { fingerprintSchemaText } from "./fingerprint";
import { schemaByRootElement, standardSchemaFingerprints } from "./manifest";

/** The compiled appendix schemas, keyed by the root element each one validates. */
export interface StandardSchemaSet {
  /** Compiled schema for each appendix root element. */
  readonly byRoot: ReadonlyMap<string, XsdSchema>;
}

/**
 * Lists schema files whose text does not match the standard fingerprints.
 *
 * @param files - Schema texts by file name.
 * @returns Chinese descriptions of missing or differing files; empty when all match.
 */
export function checkStandardSchemaFiles(files: ReadonlyMap<string, string>): string[] {
  const problems: string[] = [];
  for (const [file, expected] of Object.entries(standardSchemaFingerprints)) {
    const text = files.get(file);
    if (text === undefined) {
      problems.push(`缺少 ${file}`);
    } else if (fingerprintSchemaText(text) !== expected) {
      problems.push(`${file} 与标准附录 A 的声明不一致`);
    }
  }
  return problems;
}

/**
 * Compiles the appendix schemas after verifying they are the standard text.
 *
 * @param files - Schema texts by file name.
 * @returns Compiled schemas by root element.
 * @throws Error when any file is missing or differs from the standard.
 */
export function compileStandardSchemas(files: ReadonlyMap<string, string>): StandardSchemaSet {
  return compileVerifiedSchemas(files);
}

/**
 * Compiles the verified appendix with OFD-A declarations and the supported industry signature digest.
 * @param files - Unmodified GB/T 33190 appendix schema texts by file name.
 * @returns Schema set for a declared OFD-A package. Use the archive checks for cross-part archive requirements.
 * @throws Error when any appendix file is missing or differs from the standard.
 */
export function compileStandardArchiveSchemas(files: ReadonlyMap<string, string>): StandardSchemaSet {
  return compileVerifiedSchemas(files, archiveAttributes);
}

/** @param files - Original appendix texts. @param project - Optional documented profile changes. @returns Compiled set. */
function compileVerifiedSchemas(files: ReadonlyMap<string, string>, project?: XsdAttributeProjection): StandardSchemaSet {
  const problems = checkStandardSchemaFiles(files);
  if (problems.length > 0) {
    throw new Error(`OFD 标准 XSD 校验未通过：${problems.join("；")}`);
  }

  const byRoot = new Map<string, XsdSchema>();
  for (const [root, file] of Object.entries(schemaByRootElement)) byRoot.set(root, compileXsdSchema(file, files, project));
  return { byRoot };
}

/** @param owner - Verified schema type. @param attributes - Its declared attributes. @returns Archive declarations. */
function archiveAttributes(owner: string, attributes: XsdAttribute[]): XsdAttribute[] {
  // GB/T 42133 6.2.1 a specifies OFD-A for the root. Table 3 already names it, although the annex schema fixes OFD.
  if (owner === "OFD.xsd/OFD") return attributes.map(attribute => attribute.name === "DocType"
    ? { ...attribute, fixed: "OFD-A", type: { ...attribute.type, enumerations: ["OFD-A"] } }
    : attribute);
  // GB/T 33190 table 68 and GM/T 0099 allow the industry digest. Limit the archive profile
  // to the specific additional SM3 OID that the retention verifier can check.
  if (owner === "Signature.xsd/Signature/SignedInfo/References") return attributes.map(attribute => attribute.name === "CheckMethod"
    ? { ...attribute, type: { ...attribute.type, enumerations: ["MD5", "SHA1", "1.2.156.10197.1.401"] } }
    : attribute);
  // GB/T 42133 6.5 b permits explicit interpolation only in its false form.
  if (owner === "CT_Image") return [...attributes, { name: "Interpolate", required: false,
    type: { kind: "simple", name: "CT_Image@Interpolate", builtin: "boolean", enumerations: ["false", "0"] } }];
  return attributes;
}
