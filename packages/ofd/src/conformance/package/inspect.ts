import { unzipSync } from "fflate";
import {
  checkBasicTypes,
  checkColours,
  checkConsistency,
  checkDocumentClauses,
  checkIdentifiers,
  checkLocations,
  checkNavigation,
  checkPathData,
  checkResourceFiles,
  checkText,
  type ClauseContext,
  type ParsedPart
} from "../rules";
import { directoryOf, resolveLocation } from "../rules/context";
import type { StandardSchemaSet } from "../schema/set";
import type { ConformanceIssue, ConformancePartReport, ConformanceReport } from "../types";
import { childElements, directText } from "../xml/query";
import type { XsdTypedValue } from "../xsd/types";
import { type OFDPartInspection, inspectPart } from "./package-xml";

export { ofdNamespace, type OFDPartInspection } from "./package-xml";

/**
 * Checks a serialized OFD package against GB/T 33190-2016.
 *
 * Every XML part in the OFD namespace is validated against the appendix schema
 * for its root element; parts in other namespaces (business data referenced
 * from custom tags or extensions) are listed but not judged, because the
 * standard leaves their structure open. Clause rules then check what the
 * schemas cannot express, using the typed values the structural pass found.
 *
 * @param bytes - ZIP-encoded OFD package.
 * @param schemas - Compiled appendix schemas.
 * @param cache - Results of earlier part checks, keyed by part path and text, for checking revisions of one package.
 * @returns Parts with the schema chosen for each, and every issue found.
 */
export function inspectOFDConformance(
  bytes: Uint8Array,
  schemas: StandardSchemaSet,
  cache?: Map<string, OFDPartInspection>
): ConformanceReport {
  const issues: ConformanceIssue[] = [];
  let archive: Record<string, Uint8Array>;

  try {
    archive = unzipSync(bytes);
  } catch (error) {
    issues.push({
      source: "xml",
      rule: "xml:archive",
      part: "",
      path: "/",
      context: "archive",
      basis: "6.1 容器方案",
      message: `不是有效的 ZIP 容器：${error instanceof Error ? error.message : String(error)}`
    });
    return { parts: [], issues };
  }

  const entries = new Map(Object.entries(archive).filter(([path]) => !path.endsWith("/")));
  const parts: ConformancePartReport[] = [];
  const parsed: ParsedPart[] = [];
  const values: XsdTypedValue[] = [];

  // Phase 1: structural validation of each XML part, reusing results for parts whose text is unchanged.
  for (const [part, data] of entries) {
    const result = inspectPart(part, data, schemas, cache);
    issues.push(...result.issues);
    values.push(...result.values);

    if (result.report) {
      parts.push(result.report);
    }
    if (result.parsed) {
      parsed.push(result.parsed);
    }
  }

  // Phase 2: clause rules over the whole package.
  const context: ClauseContext = {
    entries,
    parts: parsed,
    values,
    documents: documentDirectories(parsed),
    issues
  };
  checkDocumentClauses(context);
  checkBasicTypes(context);
  checkIdentifiers(context);
  checkLocations(context);
  checkText(context);
  checkPathData(context);
  checkColours(context);
  checkResourceFiles(context);
  checkConsistency(context);
  checkNavigation(context);
  return { parts, issues };
}

/**
 * Reads document root directories from `OFD.xml`.
 *
 * @param parts - Parsed OFD-namespace parts.
 * @returns Directory of each `DocRoot`, such as `Doc_0`.
 */
function documentDirectories(parts: readonly ParsedPart[]): string[] {
  const entry = parts.find(part => part.part === "OFD.xml");
  if (!entry) {
    return [];
  }

  const roots = childElements(entry.root)
    .filter(child => child.local === "DocBody")
    .flatMap(body => childElements(body).filter(child => child.local === "DocRoot"));
  return roots.map(root => directoryOf(resolveLocation("", directText(root).trim()) ?? ""));
}
