import type { OFDTextCode } from "../../model/types";
import { OFDSourceError } from "../error";
import { copySourceTextCode, sameSourceTextCode } from "../text/placement";
import { copySourceGlyphs } from "../text/glyphs";
import type { OFDSourceFieldChange, OFDSourceObject, OFDSourceText } from "../types";
import { copySourceBoundary, sameSourceBoundary } from "./boundary";
import { copySourceMatrix, sameSourceMatrix } from "./matrix";
import type { SourceBase, SourceObjectChanges } from "./types";

/**
 * Projects net field overrides into immutable object metadata.
 * @param original - Object from the original archive.
 * @param changes - Net source field overrides.
 * @returns Immutable current object.
 */
export function projectSourceObject(
  original: OFDSourceObject,
  changes: SourceObjectChanges | undefined
): OFDSourceObject {
  if (!changes) {
    return original;
  }
  const text = original.text;
  return Object.freeze({
    ...original,
    boundary: changes.boundary ?? original.boundary,
    ctm: changes.ctm ?? original.ctm,
    ...(text && (changes.textCodes || changes.glyphs || changes.readDirection !== undefined)
      ? {
          text: Object.freeze({
            ...withDirection(text, changes.readDirection),
            ...(changes.glyphs ? { glyphs: changes.glyphs } : {}),
            codes: Object.freeze(
              text.codes.map((code, index) => changes.textCodes?.get(index) ?? code)
            )
          })
        }
      : {})
  });
}

/**
 * Validates a complete field transaction before publishing any revised source.
 * @param base - Immutable original package graph.
 * @param current - Current net overrides.
 * @param operations - Atomic operation descriptions.
 * @returns Owned net overrides, or the original map for a semantic no-op.
 */
export function applySourceOperations(
  base: SourceBase,
  current: ReadonlyMap<string, SourceObjectChanges>,
  operations: readonly OFDSourceFieldChange[]
): ReadonlyMap<string, SourceObjectChanges> {
  const next = new Map(current);
  const seen = new Set<string>();
  let modified = false;

  for (const operation of operations) {
    const original = base.objects.get(operation.key)?.object;
    if (!original) {
      throw new OFDSourceError(`Unknown OFD object: ${operation.key}`);
    }

    const fields = operationFields(operation);

    for (const field of fields) {
      const identity = JSON.stringify([operation.key, field]);
      if (seen.has(identity)) {
        throw new OFDSourceError(`Duplicate object assignment: ${operation.key}/${field}`);
      }
      seen.add(identity);
    }

    const before = projectSourceObject(original, next.get(original.key));
    const after = applyObjectOperation(before, operation);

    if (after === before) {
      continue;
    }

    modified = true;
    const overrides = netSourceOverrides(original, after);

    if (Object.keys(overrides).length) {
      next.set(original.key, overrides);
    } else {
      next.delete(original.key);
    }
  }
  return modified ? next : current;
}

/**
 * Identifies fields exclusively assigned by an operation.
 * @param operation - Supported source operation.
 * @returns Field identities used to reject duplicate assignments.
 */
function operationFields(operation: OFDSourceFieldChange): readonly string[] {
  switch (operation.type) {
    case "set-boundary":
      return ["boundary"];
    case "set-geometry":
      return ["boundary", "ctm"];
    case "set-text-code":
      return [
        `text:${operation.index}`,
        ...(operation.readDirection === undefined ? [] : ["readDirection"])
      ];
    default:
      throw new OFDSourceError("Unsupported OFD source operation.");
  }
}

/**
 * Validates and copies one operation against the currently projected object.
 * @param object - Current immutable metadata.
 * @param operation - One field assignment.
 * @returns Revised object, or the current object when all values match.
 */
function applyObjectOperation(
  object: OFDSourceObject,
  operation: OFDSourceFieldChange
): OFDSourceObject {
  if (operation.type === "set-text-code") {
    const text = object.text;
    if (!text || !Number.isSafeInteger(operation.index) || !text.codes[operation.index]) {
      throw new OFDSourceError("TextCode target does not exist.");
    }

    const code = copySourceTextCode(operation.code);
    const original = text.codes[operation.index]!;
    const angle = operation.readDirection;

    if (angle !== undefined && (text.codes.length !== 1 || ![0, 90, 180, 270].includes(angle))) {
      throw new OFDSourceError("ReadDirection requires one text run and a cardinal angle.");
    }

    const directed = withDirection(text, angle);
    let glyphs = text.glyphs;

    if (operation.glyphs) {
      const replacement = copySourceGlyphs(operation.glyphs, Array.from(code.text).length);
      if (!glyphs && text.codes.length !== 1) {
        throw new OFDSourceError("A new glyph mapping requires complete object evidence.");
      }

      const start = text.codes
        .slice(0, operation.index)
        .reduce((count, item) => count + Array.from(item.text).length, 0);
      glyphs = Object.freeze([
        ...(glyphs?.slice(0, start) ?? []),
        ...replacement,
        ...(glyphs?.slice(start + Array.from(original.text).length) ?? [])
      ]);
    } else if (glyphs && code.text !== original.text) {
      throw new OFDSourceError("Mapped text replacement requires updated glyph IDs.");
    }
    if (
      sameSourceTextCode(original, code) &&
      sameGlyphs(text.glyphs, glyphs) &&
      directed === text
    ) {
      return object;
    }
    if (!text.editable) {
      throw new OFDSourceError(text.restrictions.join(" "));
    }
    return Object.freeze({
      ...object,
      text: Object.freeze({
        ...directed,
        ...(glyphs ? { glyphs } : {}),
        codes: Object.freeze(
          text.codes.map((current, index) => (index === operation.index ? code : current))
        )
      })
    });
  }

  const boundary = copySourceBoundary(operation.boundary);
  const ctm = operation.type === "set-geometry" ? copySourceMatrix(operation.ctm) : object.ctm;

  if (sameSourceBoundary(object.boundary, boundary) && sameSourceMatrix(object.ctm, ctm)) {
    return object;
  }
  if (!object.editable) {
    throw new OFDSourceError(object.restrictions.join(" "));
  }
  if (operation.type === "set-geometry" && !object.transformable) {
    throw new OFDSourceError(object.transformRestrictions.join(" "));
  }
  return Object.freeze({ ...object, boundary, ctm });
}

/**
 * Removes every override that has returned to its original semantic value.
 * @param original - Original source metadata.
 * @param object - Current projected metadata.
 * @returns Only remaining field changes.
 */
function netSourceOverrides(
  original: OFDSourceObject,
  object: OFDSourceObject
): SourceObjectChanges {
  const textCodes = new Map<number, OFDTextCode>();
  for (const [index, code] of object.text?.codes.entries() ?? []) {
    if (!sameSourceTextCode(original.text!.codes[index]!, code)) {
      textCodes.set(index, code);
    }
  }
  return {
    ...(sameSourceBoundary(original.boundary, object.boundary)
      ? {}
      : { boundary: object.boundary }),
    ...(sameSourceMatrix(original.ctm, object.ctm) ? {} : { ctm: object.ctm }),
    ...(sameGlyphs(original.text?.glyphs, object.text?.glyphs)
      ? {}
      : { glyphs: object.text!.glyphs! }),
    ...(original.text?.readDirection === object.text?.readDirection
      ? {}
      : { readDirection: object.text?.readDirection ?? 0 }),
    ...(textCodes.size ? { textCodes } : {})
  };
}

/**
 * @param text - Indexed run metadata.
 * @param angle - Optional explicit direction.
 * @returns Text with its lexical appearance evidence updated to match the saved drawing.
 */
function withDirection(text: OFDSourceText, angle: number | undefined): OFDSourceText {
  if (angle === undefined || (text.readDirection ?? 0) === angle) {
    return text;
  }

  const [attributes, paint] = JSON.parse(text.appearance ?? "[[],[]]") as [
    [string, string][],
    unknown
  ];
  const attribute = attributes.find(item => item[0] === "ReadDirection");

  if (attribute) {
    attribute[1] = String(angle);
  } else {
    attributes.push(["ReadDirection", String(angle)]);
  }
  return { ...text, readDirection: angle, appearance: JSON.stringify([attributes, paint]) };
}

/**
 * Compares optional complete glyph evidence without allocating intermediate copies.
 * @param left - Earlier mapping or font-cmap mode.
 * @param right - Current mapping or font-cmap mode.
 * @returns Whether both mappings identify the same sequence.
 */
function sameGlyphs(
  left: readonly number[] | undefined,
  right: readonly number[] | undefined
): boolean {
  return (
    left === right ||
    (!!left &&
      !!right &&
      left.length === right.length &&
      left.every((id, index) => id === right[index]))
  );
}
