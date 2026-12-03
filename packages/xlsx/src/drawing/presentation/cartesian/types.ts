import type { Element } from "@xmldom/xmldom";

/** Native categorical and numeric axes bound by one chart plot group. */
export interface CartesianAxisPair {
  /** Category axis, or the implicit axis of a standalone legacy plot. */
  readonly category: Element | undefined;
  /** Value axis, or the implicit axis of a standalone legacy plot. */
  readonly value: Element | undefined;
}
