import type { Node } from "@quirekit/pm-model";

/**
 * A document as stored JSON. Live documents can hold attribute values JSON
 * cannot carry, such as `undefined` or `NaN`; storage keeps what a JSON round
 * trip keeps, the same form every client receives over the wire.
 *
 * @param doc - Document.
 * @returns Plain JSON.
 */
export function jsonDocument(doc: Node): unknown {
  return plainJson(doc.toJSON());
}

/**
 * @param value - JSON-like value, such as document JSON from an editor.
 * @returns What a JSON round trip keeps of it.
 */
export function plainJson(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}
