import type { Schema } from "@quirekit/pm-model";
import { canonical } from "@quirekit/collab-service";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

/** The kernel's own entries of the compatibility list (R13): wire protocol, codec, key policies and transform rules. */
export const LINEAR_COMPATIBILITY = { protocol: 1, codec: 1, keys: 1, rules: 1 } as const;

/**
 * Fingerprint of a schema for the compatibility list (R13): node and mark
 * names in order, their attribute names and defaults, content expressions,
 * groups and mark rules. Two editors whose fingerprints match encode and
 * apply changes the same way; nothing hashes functions.
 *
 * @param schema - Document schema.
 * @returns Hex SHA-256.
 */
export function schemaFingerprint(schema: Schema): string {
  const attrs = (spec: Readonly<Record<string, { readonly default?: unknown }>> | undefined) =>
    Object.keys(spec ?? {}).sort().map((name) => [name, defaultOf(spec![name]!)]);
  const nodes = Object.values(schema.nodes).map((type) => [type.name, type.spec.content ?? "", type.spec.group ?? "", type.spec.marks ?? null,
    type.spec.inline === true, type.spec.atom === true, attrs(type.spec.attrs as Record<string, { default?: unknown }> | undefined)]);
  const marks = Object.values(schema.marks).map((type) => [type.name, type.spec.excludes ?? null, type.spec.inclusive ?? null, attrs(type.spec.attrs as Record<string, { default?: unknown }> | undefined)]);
  return bytesToHex(sha256(utf8ToBytes(canonical({ nodes, marks }))));
}

/** @param spec - Attribute spec. @returns Its default in JSON form, or a marker for none or one JSON cannot carry. */
function defaultOf(spec: { readonly default?: unknown }): unknown {
  if (!("default" in spec)) return "<required>";
  try { return JSON.parse(JSON.stringify(spec.default ?? null)) as unknown; } catch { return "<opaque>"; }
}
