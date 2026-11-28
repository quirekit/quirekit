import type { ConformanceIssue } from "../types";
import { nearestId } from "../xml/query";
import type { XmlElement } from "../xml/types";
import type { XsdPartResult, XsdSchema, XsdSimpleType, XsdTypedValue } from "./types";

/** Namespace of `xmlns` declarations, which are never schema attributes. */
export const xmlnsNamespace = "http://www.w3.org/2000/xmlns/";
/** Namespace of `xsi:` attributes, which schema validators accept everywhere. */
export const xsiNamespace = "http://www.w3.org/2001/XMLSchema-instance";

/** Mutable state shared while validating one part. */
export interface ValidationContext {
  /** Compiled schema. */
  readonly schema: XsdSchema;
  /** Package entry path. */
  readonly part: string;
  /** Issue sink. */
  readonly issues: ConformanceIssue[];
  /** `xs:ID` values seen so far, by value. */
  readonly ids: Map<string, string>;
  /** Lexically valid values whose type is named, for clause checks and package-level IDREF resolution. */
  readonly values: XsdTypedValue[];
}

/**
 * Formats an attribute name independently of the prefix chosen by the writer.
 *
 * @param attribute - Instance attribute.
 * @param attribute.namespace - Attribute namespace URI.
 * @param attribute.local - Attribute local name.
 * @returns Local name, or `{uri}local` for namespaced attributes.
 */
export function attributeLabel(attribute: {
  readonly namespace: string;
  readonly local: string;
}): string {
  return attribute.namespace === ""
    ? attribute.local
    : `{${attribute.namespace}}${attribute.local}`;
}

/**
 * Records a lexically valid value of a named or identifier type.
 *
 * @param context - Shared validation state.
 * @param type - Declared simple type.
 * @param value - Value as written.
 * @param path - Indexed element path.
 * @param key - Occurrence-independent context key.
 * @param element - Element carrying the value.
 * @param ancestors - Ancestors from the root down to the parent.
 * @param attribute - Attribute name, absent for element text.
 */
export function record(
  context: ValidationContext,
  type: XsdSimpleType,
  value: string,
  path: string,
  key: string,
  element: XmlElement,
  ancestors: readonly XmlElement[],
  attribute?: string
): void {
  if (!type.name.startsWith("ST_") && type.builtin !== "ID" && type.builtin !== "IDREF") {
    return;
  }
  context.values.push({
    type: type.name,
    builtin: type.builtin,
    value,
    part: context.part,
    path,
    context: key,
    element,
    ancestors,
    ...(attribute !== undefined ? { attribute } : {})
  });
}

/**
 * Appends one XSD issue.
 *
 * @param context - Shared validation state.
 * @param rule - Stable rule identifier.
 * @param path - Indexed element path.
 * @param key - Occurrence-independent context key.
 * @param ancestors - Ancestors from the root down to the parent.
 * @param message - Chinese explanation.
 * @param element - Element the issue belongs to.
 */
export function report(
  context: ValidationContext,
  rule: string,
  path: string,
  key: string,
  ancestors: readonly XmlElement[],
  message: string,
  element: XmlElement
): void {
  const objectId = nearestId(element, ancestors);
  context.issues.push({
    source: "xsd",
    rule,
    part: context.part,
    path,
    context: key,
    basis: context.schema.file,
    message,
    ...(objectId !== undefined ? { objectId } : {})
  });
}

/**
 * Packages the outcome of validating one part.
 *
 * @param context - Shared validation state.
 * @returns Issues and typed values.
 */
export function partResult(context: ValidationContext): XsdPartResult {
  return { issues: context.issues, values: context.values };
}
