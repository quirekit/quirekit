import type { Mark } from "@quirekit/pm-model";

/** A text range sharing one mark set. */
export interface MarkRange {
  /** Range start. */
  readonly from: number;
  /** Range end. */
  readonly to: number;
  /** Marks of the range. */
  readonly marks: readonly Mark[];
}
