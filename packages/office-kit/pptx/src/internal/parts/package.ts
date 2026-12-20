// `OpcPackage` is the in-memory model of a `.pptx` archive at the OPC layer:
// an ordered list of parts plus a `[Content_Types].xml` map.
//
// Round-trip rules:
//
//   - Parts are kept in their original load order. New parts append at the
//     end. This matches what the reference desktop app emits and keeps diffs small.
//   - `.rels` files are first-class parts. They are NOT auto-regenerated from
//     a parsed model on every save — that would force callers who only edit
//     content parts to pay the cost of round-tripping every relationship.
//     Higher-level edits that need a typed view go through `getRels` / `setRels`,
//     which parse on read and re-serialize on write back into the part.
//   - Loading tolerates a few known untyped producer artifacts as opaque bytes. Callers must register an
//     override (or rely on the extension default) before adding a part whose
//     extension isn't already covered. Otherwise `validate()` will surface
//     the gap.

import { matchMediaOverrides, opaquePartType } from './producer-parts.ts';
import { strictWriter } from './dialect.ts';
import {
  type ContentTypes,
  type PartName,
  type Relationships,
  type ZipEntry,
  type ZipReadOptions,
  contentTypeResolver,
  emptyContentTypes,
  fromZipPath,
  lookupContentType,
  parseContentTypes,
  parseRels,
  partName,
  partNamesEqual,
  readZip,
  relsPartNameFor,
  serializeContentTypes,
  serializeRels,
  toZipPath,
  writeZip,
} from '../opc/index.ts';

const TEXT_DECODER = new TextDecoder();
const TEXT_ENCODER = new TextEncoder();

const decode = (b: Uint8Array): string => TEXT_DECODER.decode(b);
const encode = (s: string): Uint8Array => TEXT_ENCODER.encode(s);

/** A single OPC part: name, content type, and bytes. */
export interface Part {
  readonly name: PartName;
  contentType: string;
  data: Uint8Array;
}

// Relationships are read for every shape during rendering. Cache parsing, but
// return independent snapshots so edits remain invisible until setRels().
const parsedRels = new WeakMap<Uint8Array, Relationships>();
const readRels = (bytes: Uint8Array): Relationships => {
  let rels = parsedRels.get(bytes);
  if (!rels) {
    rels = parseRels(decode(bytes));
    parsedRels.set(bytes, rels);
  }
  return { items: rels.items.map((item) => ({ ...item })) };
};

const CONTENT_TYPES_PART = '[Content_Types].xml';

/**
 * In-memory model of an OPC package. Construct via `OpcPackage.load(bytes)`
 * to read an existing `.pptx`, or via `OpcPackage.empty()` to start from
 * scratch.
 */
export class OpcPackage {
  /**
   * Ordered list of parts. The order is the order parts will be written to
   * the ZIP central directory on `save()`. Read-only so every change goes
   * through `addPart` / `removePart` / `retainParts`, which keep the name
   * index in sync.
   */
  get parts(): readonly Part[] {
    return this.partList;
  }
  private readonly partList: Part[];
  /** Original Strict markup for unchanged parts and a reverse projection for edits. */
  strict: ReturnType<typeof strictWriter>;
  /** Mutable Content_Types map. Direct mutation is allowed. */
  contentTypes: ContentTypes;
  /** Lowercased part name → first part with that name, for `getPart`. */
  private readonly partsByName = new Map<string, Part>();

  private constructor(parts: Part[], contentTypes: ContentTypes) {
    this.partList = parts;
    this.contentTypes = contentTypes;
    this.indexParts();
  }

  private indexParts(): void {
    this.partsByName.clear();
    for (const part of this.parts) {
      const key = part.name.toLowerCase();
      if (!this.partsByName.has(key)) this.partsByName.set(key, part);
    }
  }

  /**
   * Builds an empty package containing only the two default content-type
   * entries (xml, rels). No `.rels` or content parts yet — that's the caller's
   * job. PresentationML scaffolding will populate the typical PPTX skeleton.
   */
  static empty(): OpcPackage {
    return new OpcPackage([], emptyContentTypes());
  }

  /**
   * Loads a `.pptx` file from raw bytes. Parses `[Content_Types].xml`
   * eagerly; leaves part bodies as raw `Uint8Array`s for higher layers to
   * interpret.
   *
   * Throws if the archive is not a valid ZIP, if it breaks `options.limits`,
   * or if `[Content_Types].xml` is missing or malformed.
   */
  static load(bytes: Uint8Array, options: ZipReadOptions = {}): OpcPackage {
    const zip = readZip(bytes, options);
    let contentTypes: ContentTypes | null = null;
    const parts: Part[] = [];

    for (const entry of zip.entries) {
      if (entry.name === CONTENT_TYPES_PART) {
        contentTypes = parseContentTypes(decode(entry.data));
        continue;
      }
      // Some producers (the reference desktop app on Windows, third-party tools) include
      // explicit directory entries in the ZIP central directory — zero-byte
      // names ending with "/". They are not OPC parts; skip them so part-name
      // validation does not reject them.
      if (entry.name.endsWith('/')) continue;
      const name = fromZipPath(entry.name);
      parts.push({
        name,
        contentType: '', // filled in after we've parsed Content_Types
        data: entry.data,
      });
    }

    if (contentTypes === null) {
      throw new Error('package is missing [Content_Types].xml');
    }

    matchMediaOverrides(contentTypes, parts);
    const resolveContentType = contentTypeResolver(contentTypes);
    for (const part of parts) {
      const ct = resolveContentType(part.name) ?? opaquePartType(contentTypes, part);
      if (ct === null) {
        throw new Error(
          `part "${part.name}" has no content type registered in [Content_Types].xml`,
        );
      }
      part.contentType = ct;
    }

    const pkg = new OpcPackage(parts, contentTypes);
    pkg.strict = strictWriter(parts);
    return pkg;
  }

  /**
   * Stage a synchronous multi-part edit. Writers replace immutable byte arrays.
   * Retaining existing part objects keeps unrelated open handles valid.
   * @param edit - Edit a private directory, replacing bytes rather than mutating them.
   * @returns The command result. If it throws, no new relationships or parts escape.
   */
  stage<T>(edit: (draft: OpcPackage) => T): T {
    const draft = new OpcPackage(this.parts.map(part => ({ ...part })), {
      defaults: this.contentTypes.defaults.map(item => ({ ...item })),
      overrides: this.contentTypes.overrides.map(item => ({ ...item })),
    });
    draft.strict = this.strict;
    const result = edit(draft);
    const parts = draft.parts.map(part => {
      const previous = this.getPart(part.name);
      if (!previous) return part;
      previous.data = part.data;
      previous.contentType = part.contentType;
      return previous;
    });
    this.partList.length = 0;
    for (const part of parts) this.partList.push(part);
    this.indexParts();
    this.contentTypes = draft.contentTypes;
    return result;
  }

  /** Serialize the package to a `.pptx` byte stream. */
  save(): Uint8Array {
    const entries: ZipEntry[] = [];
    entries.push({
      name: CONTENT_TYPES_PART,
      data: encode(serializeContentTypes(this.contentTypes)),
    });
    for (const part of this.parts) {
      entries.push({ name: toZipPath(part.name), data: this.strict?.(part) ?? part.data });
    }
    return writeZip(entries);
  }

  /**
   * Looks up a part by name (case-insensitive per OPC §9.1.1.7).
   */
  getPart(name: PartName): Part | null {
    return this.partsByName.get(name.toLowerCase()) ?? null;
  }

  /**
   * Adds a new part. Throws if a part with the same name (case-insensitive)
   * already exists. The caller is responsible for ensuring the content type
   * is resolvable — either by extension default or by a registered override.
   */
  addPart(name: PartName, contentType: string, data: Uint8Array): Part {
    if (this.getPart(name) !== null) {
      throw new Error(`part "${name}" already exists`);
    }
    const part: Part = { name, contentType, data };
    this.partList.push(part);
    this.partsByName.set(name.toLowerCase(), part);
    // If neither an existing default nor an existing override covers this
    // content type, register an Override so the on-disk Content_Types stays
    // consistent. Callers can replace the override later if they prefer a
    // default.
    const existing = lookupContentType(this.contentTypes, name);
    if (existing !== contentType) {
      this.contentTypes.overrides.push({ partName: name, contentType });
    }
    return part;
  }

  /**
   * Removes a part by name. Returns true if a part was removed; false if no
   * part with that name was present. Also drops any matching `Override`
   * entry from Content_Types; defaults are left untouched.
   */
  removePart(name: PartName): boolean {
    let removed = false;
    for (let i = this.partList.length - 1; i >= 0; i--) {
      const p = this.partList[i];
      if (p && partNamesEqual(p.name, name)) {
        this.partList.splice(i, 1);
        removed = true;
      }
    }
    if (removed) {
      this.partsByName.delete(name.toLowerCase());
      this.contentTypes.overrides = this.contentTypes.overrides.filter(
        (o) => !partNamesEqual(o.partName, name),
      );
    }
    return removed;
  }

  /**
   * Keeps only the parts `keep` accepts and drops the `Override` entries of
   * the removed ones, in one pass (`removePart` per part would be O(n²)).
   * Returns the removed part names in package order.
   */
  retainParts(keep: (part: Part) => boolean): PartName[] {
    const removed: PartName[] = [];
    let kept = 0;
    for (const part of this.partList) {
      if (keep(part)) this.partList[kept++] = part;
      else removed.push(part.name);
    }
    this.partList.length = kept;
    if (removed.length > 0) {
      this.indexParts();
      const gone = new Set(removed.map((name) => name.toLowerCase()));
      this.contentTypes.overrides = this.contentTypes.overrides.filter(
        (o) => !gone.has(o.partName.toLowerCase()),
      );
    }
    return removed;
  }

  /**
   * Reads (or parses, lazily) the relationships for the given part. Returns
   * `null` if the part has no sibling `.rels` part — this is normal for
   * content parts with no outgoing relationships.
   *
   * The returned `Relationships` is a fresh snapshot. Mutate it as needed,
   * then call `setRels(forPart, rels)` to persist the change back into the
   * package.
   */
  getRels(forPart: PartName): Relationships | null {
    const relsName = relsPartNameFor(forPart);
    const part = this.getPart(relsName);
    if (part === null) return null;
    return readRels(part.data);
  }

  /**
   * Writes relationships for the given part. Creates the sibling `.rels`
   * part if it didn't exist; replaces its bytes if it did. The relationships
   * part is given the standard relationships content type via the `rels`
   * extension default.
   */
  setRels(forPart: PartName, rels: Relationships): void {
    const relsName = relsPartNameFor(forPart);
    const bytes = encode(serializeRels(rels));
    const existing = this.getPart(relsName);
    if (existing !== null) {
      existing.data = bytes;
      return;
    }
    this.addPart(relsName, 'application/vnd.openxmlformats-package.relationships+xml', bytes);
  }

  /**
   * Convenience: read the package-root relationships (`/_rels/.rels`).
   * These point at the top-level parts — typically the presentation.xml,
   * core properties, and extended properties.
   */
  rootRels(): Relationships | null {
    const part = this.getPart(partName('/_rels/.rels'));
    if (part === null) return null;
    return readRels(part.data);
  }

  /** Convenience: write package-root relationships. */
  setRootRels(rels: Relationships): void {
    const name = partName('/_rels/.rels');
    const bytes = encode(serializeRels(rels));
    const existing = this.getPart(name);
    if (existing !== null) {
      existing.data = bytes;
      return;
    }
    this.addPart(name, 'application/vnd.openxmlformats-package.relationships+xml', bytes);
  }
}
