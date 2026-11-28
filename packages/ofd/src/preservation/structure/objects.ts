import { sourceTextRectangleClip } from "../text/rectangular-clip";
import { OFDSourceError } from "../error";
import { copySourceBoundary } from "../model/boundary";
import type { SourceBase } from "../model/types";
import { copySourceTextCode } from "../text/placement";
import { encodeSourceText } from "../text/codec";
import { copySourceGlyphs, serializeSourceGlyphs, sourceGlyphsMatchCmap } from "../text/glyphs";
import { sourceFontCmap } from "../text/cmap";
import { applySourceEdits, editSourceAttribute } from "../xml/edits";
import { ofdNamespace, sourceChild, sourceChildren } from "../xml/parse";
import type { SourceEdit } from "../xml/types";
import { editableSourceDocument, nextSourceObjectId } from "./documents";
import type { OFDReplaceTextObjectsChange, OFDTextObjectReplacement } from "./types";
import { sameSourceDrawingContext } from "./context";
import { hasSourceFont } from "./fonts";
import {
  editSourceTextPaint,
  serializeSourceTextRectangle,
  serializeSourceTextStroke,
  sourceTextRGBSpace
} from "./text-paint";
import { serializeSourceTextActions } from "./actions/serialize";

/** One text group replacement prepared against a source graph, not yet written. */
export interface SourceTextPlan {
  /** Page entry the edits apply to. */
  readonly pagePath: string;
  /** Owning Document entry. */
  readonly documentPath: string;
  /** Edits in the page text of the graph it was prepared on. */
  readonly edits: readonly SourceEdit[];
  /** First ID new objects could take. */
  readonly firstNewId: number;
  /** Highest object ID the replacement uses. */
  readonly maximum: number;
}

/**
 * Replaces one safe source text group while retaining other page drawing bytes.
 * @param base - Current source graph after earlier structural operations.
 * @param change - Complete replacement or insertion intent.
 * @param entries - Private transaction-owned archive map.
 */
export function replaceSourceTextObjects(
  base: SourceBase,
  change: OFDReplaceTextObjectsChange,
  entries: Map<string, Uint8Array>
): void {
  writeSourceTextPlans(base, [planSourceTextObjects(base, change)], entries);
}

/**
 * Writes prepared text group replacements: each page once with all its edits, and the Document's MaxUnitID once with
 * the highest ID a replacement raised it to, as applying them one after another would.
 * @param base - Graph the plans were prepared on.
 * @param plans - Plans in order, their edits apart from each other.
 * @param entries - Private transaction-owned archive map.
 */
export function writeSourceTextPlans(
  base: SourceBase,
  plans: readonly SourceTextPlan[],
  entries: Map<string, Uint8Array>
): void {
  const pages = new Map<string, SourceEdit[]>();
  const raised = new Map<string, number>();

  for (const plan of plans) {
    pages.set(plan.pagePath, [...(pages.get(plan.pagePath) ?? []), ...plan.edits]);
    if (plan.maximum >= plan.firstNewId) {
      raised.set(plan.documentPath, Math.max(raised.get(plan.documentPath) ?? 0, plan.maximum));
    }
  }
  // At one position a replaced range comes before an insertion, so the insertion ends up in front of the replacement,
  // as when the insertion is applied first; insertions at one position keep their order.
  for (const [path, edits] of pages) {
    const ordered = edits
      .map((edit, index) => ({ edit, index }))
      .sort(
        (a, b) =>
          a.edit.start - b.edit.start ||
          Number(a.edit.start === a.edit.end) - Number(b.edit.start === b.edit.end) ||
          a.index - b.index
      )
      .map(item => item.edit);
    entries.set(
      path,
      new TextEncoder().encode(applySourceEdits(base.xml.get(path)!.text, ordered))
    );
  }
  for (const [path, maximum] of raised) {
    const maxNode = sourceChild(
      sourceChild(editableSourceDocument(base, path), "CommonData")!,
      "MaxUnitID"
    )!;
    entries.set(
      path,
      new TextEncoder().encode(
        applySourceEdits(base.xml.get(path)!.text, [
          { start: maxNode.contentAt, end: maxNode.closeAt, value: String(maximum) }
        ])
      )
    );
  }
}

/**
 * Prepares one safe source text group replacement against a graph.
 * @param base - Current source graph.
 * @param change - Complete replacement or insertion intent.
 * @param firstNewId - First ID new objects may take; the Document's next object ID by default.
 * @returns Page edits and the IDs the replacement uses.
 */
export function planSourceTextObjects(
  base: SourceBase,
  change: OFDReplaceTextObjectsChange,
  firstNewId?: number
): SourceTextPlan {
  const anchor = base.objects.get(change.anchorKey);

  if (
    !anchor ||
    !Array.isArray(change.keys) ||
    !Array.isArray(change.objects) ||
    (!change.objects.length && !change.keys.length) ||
    change.objects.length > 10_000 ||
    new Set(change.keys).size !== change.keys.length
  ) {
    throw new OFDSourceError("Invalid text region replacement.");
  }

  editableSourceDocument(base, anchor.object.documentPath);
  // Text redrawn without clips may replace drawings whose clips were their only restriction: the clips go with them.
  const unclipped = change.objects.every(object => object.unclipped);
  const replaced = change.keys.map(key => {
    const entry = base.objects.get(key);
    const clipsOnly =
      unclipped && entry?.object.transformRestrictions.every(reason => reason.startsWith("Clips"));

    if (
      !entry ||
      entry.object.kind !== "TextObject" ||
      !entry.object.text?.editable ||
      (!entry.object.transformable && !entry.object.text?.reflowClip && !clipsOnly) ||
      !sameSourceDrawingContext(entry.element.parent, anchor.element.parent)
    ) {
      throw new OFDSourceError("Text region requires editable objects in one drawing context.");
    }
    return entry;
  });

  if (replaced.length && change.keys[0] !== change.anchorKey) {
    throw new OFDSourceError("Replacement starts at its source anchor.");
  }

  firstNewId ??= nextSourceObjectId(base, anchor.object.documentPath);
  const reused = new Set(replaced.map(entry => entry.object.id));
  const ids = new Set<string>();
  let maximum = firstNewId - 1;
  const fragments = change.objects.map(object => {
    const id = Number(object.id);

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      String(id) !== object.id ||
      ids.has(object.id) ||
      (!reused.has(object.id) && id < firstNewId)
    ) {
      throw new OFDSourceError("Duplicate or reserved text object ID.");
    }

    ids.add(object.id);
    maximum = Math.max(maximum, id);
    return serializeSourceTextObject(base, object, anchor.object.pagePath, anchor.element.parent);
  });
  const decorationKeys = change.decorationKeys ?? [];
  const decorations = change.decorations ?? [];
  const strokes = change.strokes ?? [];

  if (
    !Array.isArray(decorationKeys) ||
    !Array.isArray(decorations) ||
    !Array.isArray(strokes) ||
    decorations.length + strokes.length > 100_000 ||
    new Set([...decorationKeys, ...change.keys]).size !== decorationKeys.length + change.keys.length
  ) {
    throw new OFDSourceError("Invalid auxiliary text drawings.");
  }

  const auxiliary = decorationKeys.map(key => {
    const entry = base.objects.get(key);
    // Owned auxiliary drawings are paths or generated marker text; both are removed with their region, so they need to be
    // editable, not transformable.
    if (
      !entry ||
      (entry.object.kind !== "PathObject" && entry.object.kind !== "TextObject") ||
      !entry.object.editable ||
      entry.object.pagePath !== anchor.object.pagePath ||
      !sameSourceDrawingContext(entry.element.parent, anchor.element.parent)
    ) {
      throw new OFDSourceError(
        "Text decorations require editable drawings in the same drawing context."
      );
    }
    return entry;
  });
  const reusedDecorations = new Set(auxiliary.map(entry => entry.object.id));
  const backgrounds: string[] = [];
  const foregrounds: string[] = [];

  for (const rectangle of decorations) {
    const id = Number(rectangle.id);

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      String(id) !== rectangle.id ||
      ids.has(rectangle.id) ||
      (!reusedDecorations.has(rectangle.id) && id < firstNewId)
    ) {
      throw new OFDSourceError("Duplicate or reserved text decoration ID.");
    }

    ids.add(rectangle.id);
    maximum = Math.max(maximum, id);
    (rectangle.layer === "background" ? backgrounds : foregrounds).push(
      serializeSourceTextRectangle(rectangle, sourceTextRGBSpace(base, change.anchorKey))
    );
  }
  for (const stroke of strokes) {
    const id = Number(stroke.id);

    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      String(id) !== stroke.id ||
      ids.has(stroke.id) ||
      (!reusedDecorations.has(stroke.id) && id < firstNewId)
    ) {
      throw new OFDSourceError("Duplicate or reserved text decoration ID.");
    }

    ids.add(stroke.id);
    maximum = Math.max(maximum, id);
    foregrounds.push(serializeSourceTextStroke(stroke, sourceTextRGBSpace(base, change.anchorKey)));
  }

  fragments.unshift(...backgrounds);
  fragments.push(...foregrounds);
  const edits: SourceEdit[] = replaced.map(entry => ({
    start: entry.element.outerStart,
    end: entry.element.outerEnd,
    value: entry.object.key === change.anchorKey ? fragments.join("") : ""
  }));
  edits.push(
    ...auxiliary.map(entry => ({
      start: entry.element.outerStart,
      end: entry.element.outerEnd,
      value: ""
    }))
  );

  if (!replaced.length) {
    edits.push({
      start: anchor.element.outerEnd,
      end: anchor.element.outerEnd,
      value: fragments.join("")
    });
  }
  return {
    pagePath: anchor.object.pagePath,
    documentPath: anchor.object.documentPath,
    edits,
    firstNewId,
    maximum
  };
}

/**
 * Copies a known-safe text drawing template and replaces only its native content fields.
 * @param base - Current source graph.
 * @param object - Validated native object specification.
 * @param pagePath - Required source page for its inherited resource context.
 * @param parent - Required source layer or PageBlock.
 * @returns Complete source-compatible XML drawing element.
 */
function serializeSourceTextObject(
  base: SourceBase,
  object: OFDTextObjectReplacement,
  pagePath: string,
  parent: import("../xml/types").SourceElement | undefined
): string {
  const entry = base.objects.get(object.templateKey);
  // A template whose clips are its only restriction serves text written without clips; the clips are not copied.
  const clipsOnly =
    !!object.unclipped &&
    !!entry?.object.transformRestrictions.every(reason => reason.startsWith("Clips"));

  if (
    !entry ||
    entry.object.pagePath !== pagePath ||
    !sameSourceDrawingContext(entry.element.parent, parent) ||
    !entry.object.text?.editable ||
    (!entry.object.transformable && !entry.object.text?.reflowClip && !clipsOnly) ||
    entry.element.children.some(
      child =>
        child.namespace !== ofdNamespace ||
        !(
          ["Actions", "TextCode", "CGTransform", "FillColor", "StrokeColor"].includes(
            child.localName
          ) ||
          (child.localName === "Clips" && (entry.object.text?.reflowClip || clipsOnly))
        )
    )
  ) {
    throw new OFDSourceError("Source text requires a safe drawing template.");
  }

  const original = base.xml
    .get(pagePath)!
    .text.slice(entry.element.outerStart, entry.element.outerEnd);
  const attributes = new Set([
    "ID",
    "Boundary",
    "CTM",
    "DrawParam",
    "LineWidth",
    "Cap",
    "Join",
    "MiterLimit",
    "DashOffset",
    "DashPattern",
    "Alpha",
    "Font",
    "Size",
    "Stroke",
    "Fill",
    "HScale",
    "ReadDirection",
    "CharDirection",
    "Weight",
    "Italic",
    "BlendMode"
  ]);

  if (
    /<!--|<\?/u.test(original) ||
    [...entry.element.attributes.keys()].some(
      name => !attributes.has(name) && name !== "xmlns" && !name.startsWith("xmlns:")
    )
  ) {
    throw new OFDSourceError("Extended text metadata requires a dedicated object adapter.");
  }
  if (
    !Number.isFinite(object.size) ||
    object.size <= 0 ||
    !Array.isArray(object.codes) ||
    !object.codes.length ||
    object.codes.length > 100_000
  ) {
    throw new OFDSourceError("Invalid text object layout.");
  }

  const boundary = copySourceBoundary(object.boundary);
  const nodes = sourceChildren(entry.element, "TextCode");

  if (
    nodes.some(node =>
      [...node.attributes.keys()].some(name => !["X", "Y", "DeltaX", "DeltaY"].includes(name))
    )
  ) {
    throw new OFDSourceError("Extended TextCode attributes require a dedicated layout adapter.");
  }

  const prefix = entry.element.name.includes(":") ? entry.element.name.split(":")[0] + ":" : "";
  const texts = object.codes.map(value => copySourceTextCode(value).text);
  const counts = texts.map(text => Array.from(text).length);
  const count = counts.reduce((total, value) => total + value, 0);

  if (
    entry.object.text.glyphs &&
    !object.glyphs &&
    count &&
    (object.fontId ?? entry.object.text.fontId) === entry.object.text.fontId
  ) {
    throw new OFDSourceError(
      "Mapped templates require complete replacement glyph IDs when retaining their font."
    );
  }

  const glyphs = copySourceGlyphs(object.glyphs ?? [], object.glyphs ? count : 0);
  // Glyphs a reader derives from the embedded font's cmap stay implicit: readers disagree on how CodePosition
  // counts across several TextCodes, while every reader supports the cmap.
  const cmap = glyphs.length
    ? sourceFontCmap(base, entry, object.fontId ?? entry.object.text.fontId!)
    : undefined;
  const mappings =
    glyphs.length && !(cmap && sourceGlyphsMatchCmap(texts, glyphs, cmap))
      ? serializeSourceGlyphs(prefix, glyphs, counts)
      : [];
  const codes = object.codes
    .map((value, index) => {
      const code = copySourceTextCode(value);
      return (
        `${mappings[index] ?? ""}<${prefix}TextCode X="${code.x}" Y="${code.y}"${code.deltaX ? ` DeltaX="${code.deltaX.join(" ")}"` : ""}` +
        `${code.deltaY ? ` DeltaY="${code.deltaY.join(" ")}"` : ""}>${encodeSourceText(code.text)}</${prefix}TextCode>`
      );
    })
    .join("");
  const edits: SourceEdit[] = nodes.map((node, index) => ({
    start: node.outerStart,
    end: node.outerEnd,
    value: index ? "" : codes
  }));

  for (const node of sourceChildren(entry.element, "CGTransform")) {
    edits.push({ start: node.outerStart, end: node.outerEnd, value: "" });
  }
  if (object.unclipped) {
    for (const node of sourceChildren(entry.element, "Clips")) {
      edits.push({ start: node.outerStart, end: node.outerEnd, value: "" });
    }
  }

  editSourceAttribute(entry.element, "ID", object.id, edits);
  editSourceAttribute(
    entry.element,
    "Boundary",
    [boundary.x, boundary.y, boundary.width, boundary.height].join(" "),
    edits
  );
  editSourceAttribute(entry.element, "Size", String(object.size), edits);

  if (object.readDirection !== undefined) {
    if (object.codes.length !== 1 || ![0, 90, 180, 270].includes(object.readDirection)) {
      throw new OFDSourceError("ReadDirection requires one text run and a cardinal angle.");
    }
    editSourceAttribute(entry.element, "ReadDirection", String(object.readDirection), edits);
  }
  if (object.style) {
    editSourceTextPaint(
      entry.element,
      object.style,
      prefix,
      edits,
      object.style.color ? sourceTextRGBSpace(base, object.templateKey) : undefined
    );
  }
  if (object.fontId !== undefined) {
    if (
      !/^[1-9]\d*$/u.test(object.fontId) ||
      (object.fontId !== entry.object.text.fontId &&
        !hasSourceFont(base, entry.object.documentPath, pagePath, object.fontId))
    ) {
      throw new OFDSourceError("Invalid native font reference.");
    }
    editSourceAttribute(entry.element, "Font", object.fontId, edits);
  }

  const clip = object.unclipped ? undefined : sourceTextRectangleClip(entry.element);

  if (clip) {
    editSourceAttribute(
      clip.path,
      "Boundary",
      [clip.box.x - boundary.x, clip.box.y - boundary.y, clip.box.width, clip.box.height].join(" "),
      edits
    );
  }
  // Click actions lead the standard child sequence; the template's own actions never carry over. Pushed last so an
  // insertion at the first child's position lands before any paint edit replacing or inserting at that position.
  const actions = serializeSourceTextActions(object.actions, prefix);
  const existing = sourceChildren(entry.element, "Actions");
  existing.forEach((node, index) =>
    edits.push({ start: node.outerStart, end: node.outerEnd, value: index ? "" : actions })
  );

  if (!existing.length && actions) {
    const at = entry.element.children[0]?.outerStart ?? entry.element.closeAt;
    edits.push({ start: at, end: at, value: actions });
  }

  const offset = entry.element.outerStart;
  return applySourceEdits(
    original,
    edits.map(edit => ({ ...edit, start: edit.start - offset, end: edit.end - offset }))
  );
}
