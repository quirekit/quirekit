import type { DecodeScope } from "../tokens/types";
import type { OmmlNode } from "../types";
import type { OmmlToken } from "../tokens/types";

/** Slot decoders supplied by the entry module so structure modules stay acyclic. */
export interface DecodeContext {
  /** Flattens the content of one slot. */
  readonly tokens: (node: OmmlNode | undefined, scope?: DecodeScope) => readonly OmmlToken[];
  /** Decodes the content of one slot. */
  readonly slot: (node: OmmlNode | undefined, scope?: DecodeScope) => string;
  /** Decodes one slot as a braced group. */
  readonly group: (node: OmmlNode | undefined, scope?: DecodeScope) => string;
}
