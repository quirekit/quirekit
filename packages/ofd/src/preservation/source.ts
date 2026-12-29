import { readSourceFontFiles, readSourceFontUsage } from "./structure/font-files";
import { OFDSourceError } from "./error";
import { readSourceDocumentOverview } from "./overview/read";
import { inspectSourceArchive } from "./archive-check/inspect";
import type { OFDArchiveCheck } from "./archive-check/types";
import type { OFDDocumentOverview } from "./overview/types";
import type { OFDDocumentFontFile, OFDFontUsage } from "./structure/font-file-types";
import {
  copySourceArchive,
  findMisplacedSourceEntry,
  findSourceEntryPath,
  readSourceArchive,
  writeSourceArchive
} from "./archive";
import { readSourceBase } from "./model/read";
import { createEditableSourceBase } from "./model/editable-copy";
import { applySourceOperations, projectSourceObject } from "./model/revision";
import { changedSourceEntries } from "./model/save";
import { standardizeSourceNamespace, usesLegacySourceNamespace } from "./xml/parse";
import { nextSourceObjectId } from "./structure/documents";
import { readSourceCustomData, readSourceCustomTags } from "./structure/custom-data";
import { readSourceObjectTags } from "./structure/custom-data/objects";
import type { OFDObjectTags, OFDSourceCustomTag } from "./structure/custom-data/types";
import { readSourceAnnotations } from "./structure/annotations/read";
import type { OFDSourceAnnotation } from "./structure/annotations/types";
import { readSourcePageArea } from "./page/read";
import { sourceInsertedPagePath } from "./page/insert";
import { readSourceCreator } from "./model/info";
import { readSourceDocumentDates, readSourceDocumentInfo } from "./document-info/read";
import type { OFDDocumentDates, OFDDocumentInfo } from "./document-info/types";
import { readSourcePageTemplateObjects } from "./page-template/objects";
import { readSourcePageTemplates } from "./page-template/read";
import type { OFDPageTemplate, OFDPageTemplateObject } from "./page-template/types";
import { readSourcePermissions } from "./permissions/read";
import { readSourceAttachments } from "./attachments/read";
import type { OFDSourceAttachment } from "./attachments/types";
import { createEditReleasedSourceBase } from "./permissions/write";
import type { OFDDocumentPermissions } from "./permissions/types";
import { readSourceTextActions } from "./structure/actions/read";
import { readSourceBookmarks, readSourceOutlines } from "./navigation/outlines";
import type { OFDSourceDestination, OFDSourceOutline } from "./navigation/types";
import { sourceObjectFingerprint, sourcePageTemplateFingerprint } from "./resources/fingerprint";
import { sourceImageResource } from "./resources/read";
import { readSourceStrokePath } from "./structure/strokes/read";
import type { OFDSourceStrokePath } from "./structure/strokes/types";
import { readSourcePath } from "./structure/paths/read";
import type { OFDNativePath } from "./structure/paths/types";
import { hasSourceFont } from "./structure/fonts";
import { sourceFontBytes } from "./text/cmap";
import { inspectOFDFont, type OFDFontEvidence } from "../text/font-evidence";
import type { OFDPageArea } from "./page/types";
import type { OFDTextObjectAction } from "./structure/types";
import {
  applySourceStructure,
  changedStructurePaths,
  isSourceStructureChange,
  sourceFieldChanges
} from "./structure/revision";
import type { SourceBase, SourceObjectChanges } from "./model/types";
import type {
  OFDBoundaryChange,
  OFDSourceChange,
  OFDSourceObject,
  OFDSourceOptions,
  OFDSourceSavePlan
} from "./types";

/** Whether revisions reuse their last applied change list; switched off only to compare against applying in full. */
let sourceApplyReuse = true;
/**
 * The last few lists applied and their results, newest first. An edit signs its drawings on a snapshot and then commits
 * the same list with records added, a step or two later; a short list keeps no revision alive for long.
 */
const recentApplies: {
  readonly source: OFDSourceDocument;
  readonly changes: readonly OFDSourceChange[];
  readonly result: OFDSourceDocument;
}[] = [];

/**
 * Turns reuse of a revision's last applied change list on or off, for tests that compare both paths.
 * @param enabled - Whether to reuse.
 */
export function setOFDSourceApplyReuse(enabled: boolean): void {
  sourceApplyReuse = enabled;
}

/** An immutable OFD source revision with original bytes and minimal content overrides. */
export class OFDSourceDocument {
  readonly #base: SourceBase;
  readonly #origin: SourceBase;
  readonly #structurePaths: readonly string[];
  readonly #structureObjects: readonly string[];
  readonly #changes: ReadonlyMap<string, SourceObjectChanges>;
  readonly #objects: ReadonlyMap<string, OFDSourceObject>;
  #effectiveBase: SourceBase | undefined;
  readonly #fingerprints = new Map<string, string>();
  /** Immutable page drawing objects, in source order. */
  readonly objects: readonly OFDSourceObject[];

  /**
   * Opens one independent original source.
   * @param bytes - Complete OFD package bytes, copied on entry.
   * @param options - Optional ZIP limits and read-only version selection.
   * @returns Initial immutable source revision.
   */
  static open(bytes: Uint8Array, options: OFDSourceOptions = {}): OFDSourceDocument {
    const original = copySourceArchive(bytes, options);
    return new OFDSourceDocument(
      readSourceBase(original, readSourceArchive(original, options), undefined, false, options.versionId),
      new Map()
    );
  }

  /**
   * Creates an internal revision over an immutable source base.
   * @param base - Shared source evidence.
   * @param changes - Owned net overrides.
   * @param origin - Initial archive baseline across structural revisions.
   * @param structureObjects - Source identities touched by structural revisions.
   */
  private constructor(
    base: SourceBase,
    changes: ReadonlyMap<string, SourceObjectChanges>,
    origin = base,
    structureObjects: readonly string[] = []
  ) {
    this.#base = base;
    this.#origin = origin;
    this.#structurePaths =
      base === origin ? [] : changedStructurePaths(origin.entries, base.entries);
    this.#structureObjects = structureObjects;
    this.#changes = changes;
    this.#objects = new Map(
      [...base.objects].map(([key, entry]) => [
        key,
        projectSourceObject(entry.object, changes.get(key))
      ])
    );
    this.objects = Object.freeze([...this.#objects.values()]);
    Object.freeze(this);
  }

  /**
   * Original pages in document order.
   * @returns Immutable source page metadata.
   */
  get pages() {
    return this.#base.pages;
  }

  /** @returns Immutable version catalog in declaration order. */
  get versions() {
    return this.#base.versions;
  }

  /** @returns Versions chosen for display. Direct main document roots are not version selections. */
  get selectedVersions() {
    return this.#base.selectedVersions;
  }

  /** @returns Why auxiliary history could not provide a unique valid default, if damaged. */
  get versionIssue() {
    return this.#base.versionIssue;
  }

  /** @returns Whether the retained version inventory prevents editing, independently of Permissions/Edit. */
  get versionLocked(): boolean {
    return this.versions.length > 0 || this.versionIssue !== undefined;
  }

  /**
   * Reads effective native page geometry.
   * @param pagePath - Physical page entry.
   * @returns Inherited standard rectangles when available.
   */
  getPageArea(pagePath: string): OFDPageArea | undefined {
    return readSourcePageArea(this.#base, pagePath);
  }

  /**
   * Observed signature presence.
   * @returns Presence status without a validity claim.
   */
  get signatureStatus() {
    return this.#base.signatureStatus;
  }

  /**
   * Whether this revision carries signatures and editing them was not confirmed.
   * @returns Signature lock state.
   */
  get signatureLocked(): boolean {
    return this.#base.signatureStatus !== "absent" && !this.#base.signaturesReleased;
  }

  /**
   * Explicitly confirms editing a signed source in a new working revision, like `releaseArchive()`.
   * Signature list, descriptions and values stay byte-for-byte; edits to protected files invalidate the signatures,
   * which verification then reports. Other restrictions remain. Performs no I/O.
   * @returns New working revision, or this revision when no signature lock applies.
   */
  releaseSignatures(): OFDSourceDocument {
    if (this.documentType === "OFD-H") throw new OFDSourceError("OFD-H 病历原件须保全。");
    if (!this.signatureLocked) {
      return this;
    }
    if (this.versionLocked) throw new OFDSourceError("Versioned source editing is not supported.");
    return new OFDSourceDocument(
      readSourceBase(this.#base.original, this.#base.entries, this.#base, true),
      new Map(),
      this.#origin,
      this.#structureObjects
    );
  }

  /**
   * Reads the root DocType declaration without asserting conformance.
   * @returns Declared type, when present.
   */
  get documentType(): string | undefined {
    return this.#base.documentType;
  }

  /**
   * Explicitly releases an archive declaration in a new ordinary OFD working revision.
   * Preserves this source and its bytes; rejects independent document restrictions.
   * Performs no I/O. Hosts own confirmation and may save back to the same document.
   * @returns New working revision for OFD-A, or this revision for ordinary OFD.
   */
  releaseArchive(): OFDSourceDocument {
    if (this.documentType !== "OFD-A") {
      return this;
    }
    return new OFDSourceDocument(
      createEditableSourceBase(this.#base),
      new Map(),
      this.#origin,
      this.#structureObjects
    );
  }

  /**
   * Net change state against the opened source.
   * @returns Whether content differs.
   */
  get modified(): boolean {
    return this.#changes.size > 0 || this.#structurePaths.length > 0;
  }

  /**
   * Returns the next unused native drawing ID without changing the source.
   * @param documentPath - Existing Document entry.
   * @returns First available numeric OFD ID.
   */
  nextObjectId(documentPath: string): number {
    return nextSourceObjectId(this.#base, documentPath);
  }

  /**
   * Predicts the entry an `insert-page` operation creates, so one transaction can also move drawings onto it.
   * @param documentPath - Owning Document entry.
   * @param id - New page ID of the insertion.
   * @returns Page content entry path.
   */
  insertedPagePath(documentPath: string, id: string): string {
    return sourceInsertedPagePath(this.#base.entries, documentPath, id);
  }

  /**
   * Reads the producer declared in the document information, without trusting it as proof of origin.
   * @param documentPath - Document entry.
   * @returns Declared Creator, or undefined when absent.
   */
  creator(documentPath: string): string | undefined {
    return readSourceCreator(this.#base, documentPath);
  }

  /**
   * Reads the editable document information: title, author, subject, abstract, keywords and custom properties.
   * @param documentPath - Document entry.
   * @returns Present fields.
   */
  documentInfo(documentPath: string): OFDDocumentInfo {
    return readSourceDocumentInfo(this.#base, documentPath);
  }

  /**
   * Reads the creation and modification dates declared in the document information, as written there.
   * @param documentPath - Document entry.
   * @returns Present dates.
   */
  documentDates(documentPath: string): OFDDocumentDates {
    return readSourceDocumentDates(this.#base, documentPath);
  }

  /**
   * Lists the template pages a document declares and the pages that reference each.
   * @param documentPath - Document entry.
   * @returns Templates in declaration order.
   */
  pageTemplates(documentPath: string): readonly OFDPageTemplate[] {
    return readSourcePageTemplates(this.#base, documentPath);
  }

  /**
   * Lists the drawing objects inside the document's template pages, which `objects` leaves out.
   * @param documentPath - Document entry.
   * @returns Template objects with the template holding each.
   */
  pageTemplateObjects(documentPath: string): readonly OFDPageTemplateObject[] {
    return readSourcePageTemplateObjects(this.#base, documentPath);
  }

  /**
   * Reads the declared editing and annotation permissions.
   * @param documentPath - Document entry.
   * @returns Permissions; absent flags read as allowed.
   */
  permissions(documentPath: string): OFDDocumentPermissions {
    return readSourcePermissions(this.#base, documentPath);
  }

  /**
   * @returns Files attached to the documents, as their attachment lists declare them; reads no attached file.
   */
  get attachments(): readonly OFDSourceAttachment[] {
    return readSourceAttachments(this.#base);
  }

  /**
   * Reads an attached file.
   * @param attachment - Attachment from `attachments`.
   * @returns An independent copy of the file, or undefined when the package lacks it.
   */
  readAttachment(attachment: OFDSourceAttachment): Uint8Array | undefined {
    return attachment.path ? this.readEntry(attachment.path) : undefined;
  }

  /**
   * @returns Whether a document declares that its content may not be edited.
   */
  get editRestricted(): boolean {
    return [...this.#base.documents.keys()].some(
      path => !readSourcePermissions(this.#base, path).edit
    );
  }

  /**
   * Explicitly releases the declared editing restriction in a new working revision, like `releaseArchive()`.
   * Preserves this source; other restrictions still reject the release. Performs no I/O.
   * @returns New working revision, or this revision when editing is not restricted.
   */
  releaseEditRestriction(): OFDSourceDocument {
    if (!this.editRestricted) {
      return this;
    }
    return new OFDSourceDocument(
      createEditReleasedSourceBase(this.#base),
      new Map(),
      this.#origin,
      this.#structureObjects
    );
  }

  /**
   * Reads the click actions written on a text drawing.
   * @param key - Text drawing identity.
   * @returns URI and bookmark actions in order.
   */
  readTextActions(key: string): readonly OFDTextObjectAction[] {
    return readSourceTextActions(this.effectiveBase(), key);
  }

  /**
   * Reads the native outline tree without editing or interpreting private semantic records.
   * @param documentPath - Owning Document entry.
   * @returns Cached immutable titles, hierarchy and resolved page destinations.
   */
  readOutlines(documentPath: string): readonly OFDSourceOutline[] {
    return readSourceOutlines(this.#base, documentPath);
  }

  /**
   * Reads standard bookmark destinations without interpreting editor records.
   * @param documentPath - Owning Document entry.
   * @returns Document-local names and their original destinations, including unresolved names.
   */
  readBookmarks(documentPath: string): ReadonlyMap<string, OFDSourceDestination | undefined> {
    return readSourceBookmarks(this.#base, documentPath);
  }

  /**
   * Checks a font's document-wide visibility without interpreting page-local resources.
   * @param documentPath - Owning Document entry.
   * @param id - Native resource ID.
   * @returns Whether a shared font declaration exists.
   */
  hasDocumentFont(documentPath: string, id: string): boolean {
    return hasSourceFont(this.#base, documentPath, undefined, id);
  }

  /**
   * Lists a Document's fonts that have an embedded file.
   * @param documentPath - Document entry.
   * @returns Fonts with the entry of their file; `editor` marks fonts the editor embedded.
   */
  fontFiles(documentPath: string): readonly OFDDocumentFontFile[] {
    return Object.freeze(readSourceFontFiles(this.effectiveBase(), documentPath));
  }

  /**
   * Collects what each font draws in a Document, edits included.
   * @param documentPath - Document entry.
   * @returns Characters and glyph IDs by font resource ID.
   */
  fontUsage(documentPath: string): ReadonlyMap<string, OFDFontUsage> {
    return readSourceFontUsage(this.effectiveBase(), documentPath);
  }

  /**
   * Reads a Document's pages with their paper and layers, and every font it declares, embedded or named only.
   * @param documentPath - Document entry.
   * @returns The overview, edits included.
   */
  overview(documentPath: string): OFDDocumentOverview {
    return readSourceDocumentOverview(this.effectiveBase(), documentPath);
  }

  /**
   * Checks the package, edits included, against the long-term preservation rules of GB/T 42133-2022 (OFD-A).
   * @returns Each requirement with its clause and outcome, recommendations and external evidence apart.
   */
  inspectArchive(): OFDArchiveCheck {
    return inspectSourceArchive(this.effectiveBase());
  }

  /**
   * Inspects a font visible to a drawing without exposing or copying archive bytes.
   * @param key - Drawing whose resource scope applies.
   * @param fontId - Native font ID.
   * @param text - Text to map through the cmap.
   * @returns Exact font evidence, or undefined for a logical or missing font; invalid embedded fonts throw.
   */
  inspectTextFont(key: string, fontId: string, text = ""): OFDFontEvidence | undefined {
    const base = this.effectiveBase();
    const entry = base.objects.get(key);
    const data = entry && sourceFontBytes(base, entry, fontId);
    return data ? inspectOFDFont(data, text) : undefined;
  }

  /**
   * Reads namespace-owned business text through standard CustomTags.
   * @param documentPath - Owning Document entry.
   * @param namespace - Business namespace.
   * @returns Opaque text, or undefined when absent.
   */
  readCustomData(documentPath: string, namespace: string): string | undefined {
    return readSourceCustomData(this.#base, documentPath, namespace);
  }

  /**
   * Lists package references for business data and optional schemas.
   * @param documentPath - Owning Document entry.
   * @returns The declared tags in list order, including opaque producer-specific entries.
   */
  readCustomTags(documentPath: string): readonly OFDSourceCustomTag[] {
    return readSourceCustomTags(this.#base, documentPath);
  }

  /**
   * Resolves a structured custom tag and checks each reference within its own document and page.
   * @param documentPath - Document entry.
   * @param identifier - Exact NameSpace or TypeID from the list.
   * @returns A structured tree, or undefined when this identifier is absent.
   */
  readObjectTags(documentPath: string, identifier: string): OFDObjectTags | undefined {
    return readSourceObjectTags(this.#base, documentPath, identifier);
  }

  /**
   * Lists a document's standard page annotations without their appearances.
   * @param documentPath - Owning Document entry.
   * @returns Annotations in index and file order.
   */
  readAnnotations(documentPath: string): readonly OFDSourceAnnotation[] {
    return readSourceAnnotations(this.#base, documentPath);
  }

  /**
   * Looks up an object without exposing mutable indexes.
   * @param key - Opaque source object identity.
   * @returns Immutable object, if it exists.
   */
  getObject(key: string): OFDSourceObject | undefined {
    return this.#objects.get(key);
  }

  /**
   * @param documentPath - Owning document entry.
   * @returns Whether the document passed native ID validation, including when its edit permission is denied.
   */
  hasValidObjectIds(documentPath: string): boolean {
    return this.#base.documents.has(documentPath) && !this.#base.invalidIdDocuments.has(documentPath);
  }

  /**
   * Reads explicit opaque line paint without compiling a page scene.
   * @param key - Native path identity.
   * @returns Exact supported paint, or undefined.
   */
  readStrokePath(key: string): OFDSourceStrokePath | undefined {
    return readSourceStrokePath(this.effectiveBase(), key);
  }

  /**
   * Reads a path whose paint is fully explicit opaque RGB, as `replace-paths` writes it.
   * @param key - Existing native drawing.
   * @returns Exact path, or undefined for any other paint semantics.
   */
  readPath(key: string): OFDNativePath | undefined {
    return readSourcePath(this.effectiveBase(), key);
  }

  /**
   * Reads content evidence for a drawing and its referenced resources, never its neighbours.
   * @param key - Stable source object identity.
   * @param independentPlacement - Exclude only outer Boundary/CTM.
   * @returns SHA-256 change evidence, not cryptographic signature verification.
   */
  getObjectFingerprint(key: string, independentPlacement = false): string {
    const cacheKey = JSON.stringify([key, independentPlacement]);
    let value = this.#fingerprints.get(cacheKey);

    if (!value) {
      value = sourceObjectFingerprint(this.effectiveBase(), key, independentPlacement);
      this.#fingerprints.set(cacheKey, value);
    }
    return value;
  }

  /**
   * Reads the same content evidence for a whole template page: its drawings and the resources they reference.
   * @param documentPath - Owning Document entry.
   * @param id - Template ID.
   * @returns SHA-256 change evidence, or undefined when the template or its content is missing.
   */
  getPageTemplateFingerprint(documentPath: string, id: string): string | undefined {
    const cacheKey = JSON.stringify(["template", documentPath, id]);
    if (this.#fingerprints.has(cacheKey)) {
      return this.#fingerprints.get(cacheKey) || undefined;
    }

    const value = sourcePageTemplateFingerprint(this.effectiveBase(), documentPath, id);
    this.#fingerprints.set(cacheKey, value ?? "");
    return value;
  }

  /**
   * @param key - Native drawing identity.
   * @returns The resource ID an image drawing references, as written; undefined for other drawings.
   */
  readImageResourceId(key: string): string | undefined {
    const entry = this.#base.objects.get(key);
    return entry?.object.kind === "ImageObject"
      ? entry.element.attributes.get("ResourceID")?.value.trim()
      : undefined;
  }

  /**
   * @param key - Native image identity.
   * @returns Independent bytes of its referenced image resource.
   */
  readImage(key: string): Uint8Array {
    return sourceImageResource(this.effectiveBase(), key).data.slice();
  }

  /**
   * @returns Lazily projected evidence; ordinary selection never builds or serializes this graph.
   */
  private effectiveBase(): SourceBase {
    if (this.#effectiveBase) {
      return this.#effectiveBase;
    }
    if (!this.#changes.size) {
      return this.#base;
    }

    const entries = new Map(this.#base.entries);

    for (const [path, bytes] of changedSourceEntries(this.#base, this.#changes)) {
      entries.set(path, bytes);
    }
    return (this.#effectiveBase = readSourceBase(this.#base.original, entries, this.#base));
  }

  /**
   * Applies format operations atomically without exposing serialization to editor extensions.
   * @param changes - Format-owned operation descriptions.
   * @returns New immutable source revision, or this revision for a no-op.
   */
  apply(changes: readonly OFDSourceChange[]): OFDSourceDocument {
    if (changes.length && this.versionLocked) throw new OFDSourceError("Versioned source editing is not supported.");
    const reused = sourceApplyReuse ? this.#reuse(changes) : undefined;
    if (reused) {
      return reused;
    }

    const result = this.#apply(changes);

    if (sourceApplyReuse && result !== this) {
      recentApplies.unshift({ source: this, changes: changes.slice(), result });
      recentApplies.length = Math.min(recentApplies.length, 4);
    }
    return result;
  }

  /**
   * Continues from a recently applied list when the given one starts with it and adds structure only: fields are applied
   * before structure, so the result is the one applying the whole list gives, as an edit that is signed on a snapshot
   * and then committed in full does.
   * @param changes - Complete atomic change list.
   * @returns The revision, or undefined to apply the list from here.
   */
  #reuse(changes: readonly OFDSourceChange[]): OFDSourceDocument | undefined {
    const applied = recentApplies.find(
      item =>
        item.source === this &&
        changes.length >= item.changes.length &&
        item.changes.every((change, index) => changes[index] === change)
    );
    if (!applied) {
      return undefined;
    }

    const rest = changes.slice(applied.changes.length);
    const result = applied.result;

    if (!rest.every(isSourceStructureChange)) {
      return undefined;
    }
    // The whole list is refused exactly as applying it at once would refuse it.
    sourceFieldChanges(changes);
    return rest.length ? result.apply(rest) : result;
  }

  /**
   * @param changes - Complete atomic change list.
   * @returns New revision, or this revision for a no-op.
   */
  #apply(changes: readonly OFDSourceChange[]): OFDSourceDocument {
    const fields = sourceFieldChanges(changes);
    const next = applySourceOperations(this.#base, this.#changes, fields);
    const structure = changes.filter(isSourceStructureChange);

    if (!structure.length) {
      return next === this.#changes
        ? this
        : new OFDSourceDocument(this.#base, next, this.#origin, this.#structureObjects);
    }

    const entries = new Map(this.#base.entries);

    for (const [path, bytes] of changedSourceEntries(this.#base, next)) {
      entries.set(path, bytes);
    }

    const projected = next.size
      ? readSourceBase(this.#origin.original, entries, this.#base)
      : this.#base;
    const prepared = applySourceStructure(projected, structure);
    const base = prepared.base;

    if (next === this.#changes && !changedStructurePaths(entries, base.entries).length) {
      return this;
    }

    const objects = new Set([...this.#structureObjects, ...next.keys(), ...prepared.objects]);
    return new OFDSourceDocument(base, new Map(), this.#origin, Object.freeze([...objects]));
  }

  /**
   * Validates and atomically applies boundary assignments to a new source revision.
   * @param assignments - Boundary replacements; duplicate targets are rejected.
   * @returns New revision, or this revision when there is no net change.
   */
  withBoundaries(assignments: readonly OFDBoundaryChange[]): OFDSourceDocument {
    return this.apply(assignments.map(assignment => ({ ...assignment, type: "set-boundary" })));
  }

  /**
   * Describes the exact package entries changed by this revision.
   * @returns Immutable minimal persistence plan.
   */
  planSave(): OFDSourceSavePlan {
    return Object.freeze({
      modified: this.modified,
      signatureStatus: this.signatureStatus,
      changedObjects: Object.freeze(
        this.modified
          ? [...new Set([...this.#structureObjects, ...this.#changes.keys()])].sort()
          : []
      ),
      changedEntries: Object.freeze([...this.pendingEntryPaths()].sort())
    });
  }

  /**
   * Lists the package entries that saving this revision rewrites, relative to the originally opened bytes, without
   * serializing them: structural revisions record their paths, and every object edit belongs to its page entry.
   * Hosts compare it with the files a signature protects to tell, before saving, which signatures the save would break.
   * @returns Entry paths, in no particular order.
   */
  pendingEntryPaths(): readonly string[] {
    const paths = new Set(this.#structurePaths);
    for (const key of this.#changes.keys()) {
      paths.add(this.#base.objects.get(key)!.object.pagePath);
    }
    return Object.freeze([...paths]);
  }

  /**
   * Reads an independent copy of a current package entry.
   * @param path - Normalized package entry path.
   * @returns Copied payload, or undefined for an absent entry.
   */
  readEntry(path: string): Uint8Array | undefined {
    return (
      changedSourceEntries(this.#base, this.#changes).get(path) ?? this.#base.entries.get(path)
    )?.slice();
  }

  /**
   * Finds the entry a reference names, tolerating a producer that wrote the path in a different letter case than the
   * archive member, as long as exactly one member matches.
   * @param path - Normalized package entry path.
   * @returns The existing member path, or undefined when none or several match.
   */
  resolveEntryPath(path: string): string | undefined {
    return findSourceEntryPath(this.#base.entries, path);
  }

  /**
   * Finds a resource a producer stored in another folder of the same document than its reference names, for preview.
   * @param path - Normalized package entry path.
   * @returns The only same-named member of that document, if any.
   */
  findMisplacedEntry(path: string): string | undefined {
    return findMisplacedSourceEntry(this.#base.entries, path);
  }

  /**
   * Tells whether an entry holds bytes this library's writers produced in an edit rather than bytes read from the
   * opened package; readers may skip re-checking such XML for well-formedness.
   * @param path - Normalized package entry path.
   * @returns Whether the current payload differs from the opened package's.
   */
  isWrittenEntry(path: string): boolean {
    const current =
      changedSourceEntries(this.#base, this.#changes).get(path) ?? this.#base.entries.get(path);
    return current !== undefined && current !== this.#origin.entries.get(path);
  }

  /**
   * Compares effective archive members across any two immutable source revisions.
   * @param previous - Earlier revision, including an independently opened package.
   * @returns Added, removed or byte-different entry paths, without exposing owned payloads.
   */
  changedEntriesSince(previous: OFDSourceDocument): readonly string[] {
    const before = new Map(previous.#base.entries);
    const after = new Map(this.#base.entries);

    for (const [path, bytes] of changedSourceEntries(previous.#base, previous.#changes)) {
      before.set(path, bytes);
    }
    for (const [path, bytes] of changedSourceEntries(this.#base, this.#changes)) {
      after.set(path, bytes);
    }
    return Object.freeze(changedStructurePaths(before, after));
  }

  /**
   * Serializes a stable snapshot without mutating its original baseline.
   * @returns Independent original bytes for no-op, or a minimally changed package.
   */
  save(): Uint8Array {
    if (!this.modified) {
      return this.#base.original.slice();
    }

    const entries = new Map(this.#base.entries);

    for (const [path, bytes] of changedSourceEntries(this.#base, this.#changes)) {
      entries.set(path, bytes);
    }
    // A package in the early namespace is written back in the standard one as a whole: rewriting only the edited parts
    // would leave references between parts that a strict reader cannot follow. Signature parts keep their signed bytes.
    if (usesLegacySourceNamespace(this.#origin.entries.get("OFD.xml"))) {
      for (const [path, bytes] of entries) {
        if (/\.xml$/iu.test(path) && !/(^|\/)(Signs?|Seals?)\/|Signatures?\.xml$/iu.test(path)) {
          entries.set(path, standardizeSourceNamespace(bytes));
        }
      }
    }
    return writeSourceArchive(entries, this.#origin);
  }
}

/**
 * Opens an OFD package without rebuilding its original XML or ZIP.
 * @param bytes - Complete source package.
 * @param options - Optional unpacking limits and read-only version selection.
 * @returns Immutable source document.
 */
export function openOFDSource(
  bytes: Uint8Array,
  options: OFDSourceOptions = {}
): OFDSourceDocument {
  return OFDSourceDocument.open(bytes, options);
}
