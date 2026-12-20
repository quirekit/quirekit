import type { QuireKitKbdSize } from "@quirekit/ui/shared";

/** Inline key hint. */
export interface QuireKbdProps {
  /** Keys in display order. */
  keys: readonly string[];
  /** Accessible label overriding the expanded key names. */
  label?: string;
  /** Independent keycap size. */
  size?: QuireKitKbdSize;
}
