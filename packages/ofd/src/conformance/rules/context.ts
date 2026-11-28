import type { ConformanceIssue } from "../types";
import { nearestId } from "../xml/query";
import type { XmlElement } from "../xml/types";
import type { XsdTypedValue } from "../xsd/types";

/** One parsed XML part in the OFD namespace. */
export interface ParsedPart {
  /** Package entry path. */
  readonly part: string;
  /** Parsed root element. */
  readonly root: XmlElement;
}

/** Everything clause rules may read about a package. */
export interface ClauseContext {
  /** Every package entry by normalized path. */
  readonly entries: ReadonlyMap<string, Uint8Array>;
  /** Parsed OFD-namespace parts in package order. */
  readonly parts: readonly ParsedPart[];
  /** Typed values reported by the structural check, in package order. */
  readonly values: readonly XsdTypedValue[];
  /** Directory of each document root, such as `Doc_0`, from `OFD.xml`. */
  readonly documents: readonly string[];
  /** Issue sink. */
  readonly issues: ConformanceIssue[];
}

/** Where an issue was found. */
export interface IssueSite {
  /** Package entry path. */
  readonly part: string;
  /** Indexed element path. */
  readonly path: string;
  /** Element the issue belongs to. */
  readonly element: XmlElement;
  /** Ancestors from the root down to the element's parent. */
  readonly ancestors: readonly XmlElement[];
}

/**
 * Appends one clause issue.
 *
 * @param context - Clause context holding the issue sink.
 * @param site - Location of the issue.
 * @param rule - Stable rule identifier without the `clause:` prefix.
 * @param key - Occurrence-independent context key.
 * @param basis - Standard clause or table, such as `表 45`.
 * @param message - Chinese explanation.
 */
export function reportClause(
  context: ClauseContext,
  site: IssueSite,
  rule: string,
  key: string,
  basis: string,
  message: string
): void {
  const objectId = nearestId(site.element, site.ancestors);
  context.issues.push({
    source: "clause",
    rule: `clause:${rule}`,
    part: site.part,
    path: site.path,
    context: key,
    basis,
    message,
    ...(objectId !== undefined ? { objectId } : {})
  });
}

/**
 * Splits an `ST_Array` value into its elements.
 *
 * @param value - Array value as written.
 * @returns Whitespace-separated tokens.
 */
export function arrayTokens(value: string): string[] {
  return value.trim() === "" ? [] : value.trim().split(/\s+/u);
}

/** XSD double lexical form; `ST_Box`, `ST_Pos` and numeric arrays use it for each number. */
export const numberPattern = /^(?:[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)$/u;

/**
 * Returns the directory part of a package path.
 *
 * @param path - Package entry path without a leading slash.
 * @returns Directory path without a trailing slash; empty at the root.
 */
export function directoryOf(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash < 0 ? "" : path.slice(0, slash);
}

/**
 * Resolves an `ST_Loc` against a base directory.
 *
 * @param base - Base directory without a trailing slash.
 * @param location - Location as written; a leading `/` starts at the package root.
 * @returns Normalized package path, or undefined when it climbs above the root.
 */
export function resolveLocation(base: string, location: string): string | undefined {
  const absolute = location.startsWith("/");
  const segments = absolute ? [] : base.split("/").filter(Boolean);

  for (const segment of location.split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      if (segments.length === 0) {
        return undefined;
      }
      segments.pop();
    } else {
      segments.push(segment);
    }
  }
  return segments.join("/");
}

/**
 * Finds the document directory that owns a package entry.
 *
 * @param documents - Document directories from `OFD.xml`.
 * @param part - Package entry path.
 * @returns Owning document directory, or undefined for package-level entries.
 */
export function documentOf(documents: readonly string[], part: string): string | undefined {
  return [...documents]
    .sort((left, right) => right.length - left.length)
    .find(directory => (directory === "" ? part !== "OFD.xml" : part.startsWith(`${directory}/`)));
}
