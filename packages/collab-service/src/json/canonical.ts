import type { Json } from "./types";

/**
 * Validates and canonicalizes JSON without treating object key order as identity.
 * @param value - Input that must be finite, acyclic plain JSON.
 * @returns Deterministic JSON encoding.
 */
export function canonical(value: unknown): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype) {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  // PM produces attribute dictionaries with a null prototype.
  if (typeof value === "object" && value !== null && Object.getPrototypeOf(value) === null) {
    return canonical({ ...value });
  }
  throw new Error("Expected finite plain JSON");
}

/**
 * Detaches a JSON value from caller-owned mutable objects.
 * @param value - JSON-safe input.
 * @returns Deep JSON copy.
 */
export function copy<T>(value: T): T { return JSON.parse(canonical(value)) as T; }

/**
 * Reads a checked JSON representation from a runtime object.
 * @param value - Value to validate and detach.
 * @returns Owned JSON value.
 */
export function json(value: unknown): Json { return JSON.parse(canonical(value)) as Json; }

/**
 * Compares JSON values structurally.
 * @param left - First value.
 * @param right - Second value.
 * @returns Whether their canonical encodings match.
 */
export function equal(left: unknown, right: unknown): boolean { return canonical(left) === canonical(right); }

/**
 * Captures an untrusted request as an owned canonical copy with its encoded size.
 * @param value - Request as received.
 * @returns Owned copy and UTF-8 byte count, or null when it is not plain finite JSON.
 */
export function capture<T>(value: unknown): { readonly value: T; readonly bytes: number } | null {
  try {
    const text = canonical(value);
    return { value: JSON.parse(text) as T, bytes: new TextEncoder().encode(text).length };
  } catch { return null; }
}
