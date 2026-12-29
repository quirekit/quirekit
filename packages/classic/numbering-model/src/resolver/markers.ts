import { createQuireSubtreePredicate, visitQuireMatchingDescendants } from "@quirekit/core";
import { createNumberingCounter } from "@quirekit/numbering";
import type { Node as ProseMirrorNode } from "@quirekit/pm";
import { resolveWordDefaultTabInterval } from "@quirekit/classic-paragraph-model";
import { resolveWordParagraphStyleRegistry } from "@quirekit/classic-styles-model";
import type {
  ResolvedWordNumberingMarker,
  WordNumberingLevel,
  WordNumberingRegistry
} from "../types";
import { resolveWordNumberingCounterKey, resolveWordNumberingRegistry } from "../model";
import { resolveWordEffectiveParagraphNumbering } from "./effective";
import { resolveEffectiveWordListIndentation } from "./indentation";
import { resolveWordNumberingTabs } from "./tabs";
import { readNumberingLevels } from "./template";
import { resolveWordNumberingCounted } from "./revisions";

/**
 * Resolves all generated Word list markers in document order.
 *
 * @param document - Canonical ProseMirror document.
 * @returns Marker records keyed by paragraph start position.
 */
export function resolveWordNumberingMarkers(
  document: ProseMirrorNode
): ReadonlyMap<number, ResolvedWordNumberingMarker> {
  // Layout and field evaluation both read the markers of each document.
  let markers = markersByDocument.get(document);
  if (markers === undefined) {
    markers = resolveDocumentMarkers(document);
    markersByDocument.set(document, markers);
  }
  return markers;
}

/** Subtree tests for numbered paragraphs, per raw style registry attribute. */
const numberedPredicates = new WeakMap<object, (node: ProseMirrorNode) => boolean>();

/** Key of the subtree test used by documents without a style registry attribute. */
const unstyledDocumentKey = {};

/**
 * Reads the subtree test for paragraphs that receive a marker.
 *
 * Whether a paragraph is numbered depends on its own attributes and the named
 * styles, so the memoized test is kept per style registry attribute value.
 *
 * @param rawStyleRegistry - Document style registry attribute owning the memo.
 * @param styleRegistry - Registry resolved from that attribute.
 * @returns Whether a node or any of its descendants is a numbered paragraph.
 */
function readNumberedPredicate(
  rawStyleRegistry: unknown,
  styleRegistry: ReturnType<typeof resolveWordParagraphStyleRegistry>
): (node: ProseMirrorNode) => boolean {
  const key = typeof rawStyleRegistry === "object" && rawStyleRegistry !== null ? rawStyleRegistry : unstyledDocumentKey;
  let predicate = numberedPredicates.get(key);
  if (predicate === undefined) {
    predicate = createQuireSubtreePredicate(node => node.isTextblock
      && resolveWordEffectiveParagraphNumbering(node, styleRegistry) !== null);
    numberedPredicates.set(key, predicate);
  }
  return predicate;
}

/** Resolved markers per immutable document. */
const markersByDocument = new WeakMap<ProseMirrorNode, ReadonlyMap<number, ResolvedWordNumberingMarker>>();

/**
 * Runs the document-order counter state machine once.
 *
 * @param document - Canonical ProseMirror document.
 * @returns Marker records keyed by paragraph start position.
 */
function resolveDocumentMarkers(
  document: ProseMirrorNode
): ReadonlyMap<number, ResolvedWordNumberingMarker> {
  const registry = resolveWordNumberingRegistry(
    document.attrs.wordNumberingRegistry
  );
  const styleRegistry = resolveWordParagraphStyleRegistry(
    document.attrs.wordStyleRegistry
  );
  const counters = createNumberingCounter();
  const markers = new Map<number, ResolvedWordNumberingMarker>();

  // Numbering is a document-order state machine. This traversal is the sole
  // counter authority; renderer backends receive only immutable marker records.
  visitQuireMatchingDescendants(document, readNumberedPredicate(document.attrs.wordStyleRegistry, styleRegistry), (node, position) => {
    if (!node.isTextblock) return true;
    const effective = resolveWordEffectiveParagraphNumbering(node, styleRegistry);
    if (effective === null) return false;
    const reference = effective.numbering;
    const resolved = resolveWordNumberingLevel(
      registry,
      reference.numId,
      reference.level
    );
    if (resolved === undefined) return false;
    const { definition, level } = resolved;
    const checked = reference.task?.checked ?? null;
    const counterKey = resolveWordNumberingCounterKey(registry, reference.numId);
    // A paragraph without a number keeps its marker, empty, so that the text still starts after it.
    const marker = counters.next({
      key: counterKey,
      levels: readNumberingLevels(definition.levels),
      level: reference.level,
      startOverride: reference.startOverride,
      counted: resolveWordNumberingCounted(node),
      checked
    });
    markers.set(position, {
      position,
      text: marker.text,
      ...(marker.value === undefined ? {} : { counter: marker.value, counterValues: marker.counters }),
      counterKey,
      kind: marker.kind,
      numId: reference.numId,
      level: reference.level,
      suffix: level.suffix,
      justification: level.justification,
      levelIndentation: level.paragraphIndentation,
      tabs: resolveWordNumberingTabs(level, node, styleRegistry),
      defaultTabStopTwips: resolveWordDefaultTabInterval(document.attrs.wordSettings),
      indentation: resolveEffectiveWordListIndentation(
        level.paragraphIndentation,
        node,
        styleRegistry,
        effective.sourceStyleId
      ),
      checked,
      ...(level.markerStyle === undefined ? {} : { markerStyle: level.markerStyle }),
      ...(level.pictureBullet === undefined || checked !== null || marker.value === undefined ? {} : { pictureBullet: level.pictureBullet })
    });
    return false;
  });

  return markers;
}

/**
 * Resolves one concrete instance and effective level definition.
 *
 * @param registry - Valid document numbering registry.
 * @param numId - Concrete instance id.
 * @param levelIndex - Zero-based level index.
 * @returns Definition and level, or undefined for a dangling reference.
 */
export function resolveWordNumberingLevel(
  registry: WordNumberingRegistry,
  numId: string,
  levelIndex: number
): {
  /** Abstract definition owning the level. */
  readonly definition: WordNumberingRegistry["abstractNums"][string];
  /** Effective level selected by the paragraph. */
  readonly level: WordNumberingLevel;
} | undefined {
  const instance = registry.nums[numId];
  const definition = instance === undefined
    ? undefined
    : registry.abstractNums[instance.abstractNumId];
  const level = definition?.levels[String(levelIndex)];
  return definition === undefined || level === undefined
    ? undefined
    : { definition, level };
}
