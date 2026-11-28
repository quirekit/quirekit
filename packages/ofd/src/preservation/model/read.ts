import { resolveSourceLocation } from "../archive";
import { OFDSourceError } from "../error";
import { ofdNamespace, parseSourceXml, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceElement, SourceXml } from "../xml/types";
import type { OFDSourcePage } from "../types";
import { collectSourceIds, indexSourceObjects } from "./objects";
import type { IndexedSourceObject, SourceBase } from "./types";

/**
 * Versions read and edited with the GB/T 33190-2016 model. Producers write 1.1 and 1.2 with the 1.0 namespace and
 * structure (page rotation, extra permission flags, unreferenced side parts); saving keeps the declared version.
 */
const editableVersions: ReadonlySet<string> = new Set(["1.0", "1.1", "1.2"]);

/**
 * Follows the document/page graph while retaining every original archive member.
 * @param original - Owned copy of the original ZIP.
 * @param entries - Owned uncompressed members.
 * @param previous - Immutable evidence from the preceding private revision.
 * @param signaturesReleased - Overrides the inherited confirmation to edit a signed source.
 * @returns Internal source graph shared by immutable revisions.
 */
export function readSourceBase(
  original: Uint8Array,
  entries: ReadonlyMap<string, Uint8Array>,
  previous?: SourceBase,
  signaturesReleased = previous?.signaturesReleased ?? false
): SourceBase {
  const xml = new Map<string, SourceXml>();
  const objects = new Map<string, IndexedSourceObject>();
  const pageObjects = new Map<string, readonly IndexedSourceObject[]>();
  const previousPages = new Map(previous?.pages.map(page => [page.path, page]));
  const pages: OFDSourcePage[] = [];
  const documents = new Map<string, readonly string[]>();
  const invalidIdDocuments = new Set<string>();
  const root = load("OFD.xml", "OFD");
  const bodies = sourceChildren(root, "DocBody");

  if (!bodies.length) {
    throw new OFDSourceError("OFD.xml has no DocBody.");
  }

  const signed = bodies.some(body => sourceChildren(body, "Signatures").length > 0);
  const globalRestrictions: string[] =
    signed && !signaturesReleased
      ? ["Signature present; signed documents are read-only until editing is confirmed."]
      : [];
  const documentType = root.attributes.get("DocType")?.value;

  if (documentType === "OFD-A") {
    globalRestrictions.push("OFD-A archive documents are read-only.");
  }
  if (documentType === "OFD-H") {
    globalRestrictions.push("OFD-H medical originals are read-only.");
  }

  const version = root.attributes.get("Version")?.value;

  if (version && !editableVersions.has(version)) {
    globalRestrictions.push(`Unsupported OFD version: ${version}`);
  }

  const documentPaths = new Set<string>();
  const pagePaths = new Set<string>();

  for (const body of bodies) {
    const location = sourceChild(body, "DocRoot")?.text.trim();
    if (!location) {
      throw new OFDSourceError("DocBody is missing DocRoot.");
    }

    const documentPath = resolveSourceLocation("OFD.xml", location);

    if (documentPaths.has(documentPath)) {
      throw new OFDSourceError(`Duplicate document path: ${documentPath}`);
    }

    documentPaths.add(documentPath);
    const document = load(documentPath, "Document");
    const restrictions = [...globalRestrictions, ...documentRestrictions(document)];

    if (sourceChild(body, "Versions")) {
      restrictions.push("Versioned source editing is not supported.");
    }
    // Element IDs that are not unique or not positive leave nothing safe to edit by ID; the document still opens,
    // read-only. Layer IDs are tolerated, see `collectSourceIds`.
    const idProblem = sourceIdProblem(document, documentPath);
    // A revision must not introduce the problem: only IDs the original already had are tolerated.
    if (idProblem && previous && !previous.invalidIdDocuments.has(documentPath)) {
      throw new OFDSourceError(idProblem);
    }
    if (idProblem) {
      invalidIdDocuments.add(documentPath);
      restrictions.push(`${idProblem}; editing is disabled.`);
    }

    documents.set(documentPath, Object.freeze(restrictions));
    const priorRestrictions = previous?.documents.get(documentPath);
    const samePolicy =
      priorRestrictions?.length === restrictions.length &&
      restrictions.every((restriction, index) => restriction === priorRestrictions[index]);
    const pageList = sourceChild(document, "Pages");

    if (!pageList) {
      throw new OFDSourceError(`Document is missing Pages: ${documentPath}`);
    }
    for (const pageEntry of sourceChildren(pageList, "Page")) {
      const id = pageEntry.attributes.get("ID")?.value;
      const baseLoc = pageEntry.attributes.get("BaseLoc")?.value;

      if (!id || !baseLoc) {
        throw new OFDSourceError("Page is missing ID or BaseLoc.");
      }

      const path = resolveSourceLocation(documentPath, baseLoc);

      if (pagePaths.has(path)) {
        throw new OFDSourceError(`Duplicate page path: ${path}`);
      }

      pagePaths.add(path);
      const page = Object.freeze({ id, path, documentPath });
      const content = load(path, "Page");
      pages.push(page);
      // Reuse page-local evidence only after validating the current graph and inherited policy.
      const priorPage = previousPages.get(path);
      let indexed =
        samePolicy &&
        priorPage?.id === id &&
        priorPage.documentPath === documentPath &&
        xml.get(path) === previous?.xml.get(path)
          ? previous?.pageObjects.get(path)
          : undefined;

      if (!indexed) {
        const local = new Map<string, IndexedSourceObject>();
        indexSourceObjects(content, page, restrictions, local);
        indexed = Object.freeze([...local.values()]);
      }

      pageObjects.set(path, indexed);

      for (const entry of indexed) {
        objects.set(entry.object.key, entry);
      }
    }
  }
  // Writers replace entry payloads between operations. Each revision owns its Map snapshot.
  return {
    original,
    documentType,
    entries: new Map(entries),
    xml,
    objects,
    pageObjects,
    documents,
    invalidIdDocuments,
    pages: Object.freeze(pages),
    signatureStatus: signed ? "present-unverified" : "absent",
    signaturesReleased: signed && signaturesReleased
  };

  /**
   * Checks the IDs of a document and its pages.
   * @param document - Document root.
   * @param documentPath - Its package path.
   * @returns Why the IDs cannot address objects, or undefined when they are unique positive integers.
   */
  function sourceIdProblem(document: SourceElement, documentPath: string): string | undefined {
    const ids = new Set<string>();
    const layers = new Set<string>();
    try {
      collectSourceIds(document, ids, layers);
      for (const entry of sourceChildren(sourceChild(document, "Pages") ?? document, "Page")) {
        const baseLoc = entry.attributes.get("BaseLoc")?.value;
        if (baseLoc) {
          collectSourceIds(load(resolveSourceLocation(documentPath, baseLoc), "Page"), ids, layers);
        }
      }
      return undefined;
    } catch (error) {
      if (!(error instanceof OFDSourceError) || !/OFD ID/u.test(error.message)) {
        throw error;
      }
      return error.message;
    }
  }

  /**
   * Reuses unchanged owned XML while validating every referenced standard root.
   * @param path - Normalized package entry path.
   * @param expected - Expected root local name.
   * @returns Referenced root element.
   */
  function load(path: string, expected: string): SourceElement {
    let source = xml.get(path);

    if (!source) {
      const bytes = entries.get(path);
      if (!bytes) {
        throw new OFDSourceError(`Missing OFD entry: ${path}`);
      }

      source = previous?.entries.get(path) === bytes ? previous.xml.get(path) : undefined;
      // An entry whose bytes differ from the preceding revision's was serialized by a writer from validated XML.
      source ??= parseSourceXml(bytes, path, !!previous && previous.entries.get(path) !== bytes);
      xml.set(path, source);
    }
    if (source.root.namespace !== ofdNamespace || source.root.localName !== expected) {
      throw new OFDSourceError(`Expected OFD ${expected} root: ${path}`);
    }
    return source.root;
  }
}

/**
 * Computes conservative editing restrictions from document permission metadata.
 * @param document - Standard Document element.
 * @returns Reasons an unverified source must remain read-only.
 */
function documentRestrictions(document: SourceElement): string[] {
  const permissions = sourceChild(document, "Permissions");
  if (!permissions) {
    return [];
  }

  const restrictions: string[] = [];
  const edit = sourceChild(permissions, "Edit")?.text.trim();

  if (edit !== undefined && edit !== "true" && edit !== "1") {
    restrictions.push("Document Edit permission does not allow changes.");
  }
  if (sourceChild(permissions, "ValidPeriod")) {
    restrictions.push("Time-dependent permissions require a host policy.");
  }
  return restrictions;
}
