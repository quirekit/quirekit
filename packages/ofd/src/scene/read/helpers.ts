import { OFDSourceError } from "../../preservation/error";
import { sourceNumber } from "../../preservation/model/matrix";
import type { SourceElement } from "../../preservation/xml/types";

/**
 * Resolves a numeric attribute or its standard default.
 * @param node - Source element.
 * @param name - Attribute name.
 * @param fallback - Default for an omitted attribute.
 * @returns Finite numeric value.
 */
export function sceneNumber(node: SourceElement, name: string, fallback: number): number {
  const value = node.attributes.get(name)?.value;
  return value === undefined ? fallback : sourceNumber(value.trim());
}

/**
 * Reads an XML boolean using its two permitted lexical forms.
 * @param node - Source element.
 * @param name - Attribute name.
 * @param fallback - Standard default.
 * @returns Decoded boolean.
 */
export function sceneBoolean(node: SourceElement, name: string, fallback: boolean): boolean {
  const value = node.attributes.get(name)?.value;
  if (value === undefined) {
    return fallback;
  }
  if (value === "true" || value === "1") {
    return true;
  }
  if (value === "false" || value === "0") {
    return false;
  }

  throw new OFDSourceError(`无法解释 ${name} 的布尔值。`);
}

/**
 * Normalizes an unsigned resource reference without losing scope.
 * @param value - Attribute value.
 * @returns Canonical resource key.
 */
export function sceneReference(value: string | undefined): string {
  if (
    !value ||
    !/^\d+$/u.test(value) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) < 1
  ) {
    throw new OFDSourceError("资源引用无效。");
  }
  return String(Number(value));
}

/**
 * Reads colour components: decimal numbers or, as GB/T 33190 8.3.2 allows, hexadecimal ones prefixed with `#`.
 * Some producers separate components with commas; they read the same.
 * @param value - `Value` or palette entry text.
 * @returns The components, or undefined when one is not a number.
 */
export function sceneColorComponents(value: string): readonly number[] | undefined {
  const tokens = value
    .trim()
    .split(/[\s,]+/u)
    .filter(Boolean);
  const components = tokens.map(token =>
    /^#[0-9a-f]+$/iu.test(token) ? parseInt(token.slice(1), 16) : Number(token)
  );
  return components.every(Number.isFinite) &&
    tokens.every(
      token => token.startsWith("#") || /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/iu.test(token)
    )
    ? components
    : undefined;
}
