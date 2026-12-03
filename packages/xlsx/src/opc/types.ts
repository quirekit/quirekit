import type { Element } from "@xmldom/xmldom";

/** One relationship and its normalized internal part target. */
export interface PackageRelationship {
  /** Relationship ID scoped to the owner part. */
  readonly id: string;
  /** Full relationship type URI. */
  readonly type: string;
  /** Internal archive path, or null for an external target. */
  readonly path: string | null;
  /** Source node retained for targeted updates. */
  readonly element: Element;
}
