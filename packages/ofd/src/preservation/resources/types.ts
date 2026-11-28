import type { SourceElement } from "../xml/types";

/** One scoped resource declaration and its archive location. */
export interface SourceResource {
  /** Owning resource XML path. */
  readonly path: string;
  /** Res/BaseLoc resolved to a synthetic archive child. */
  readonly base: string;
  /** Retained standard resource element. */
  readonly node: SourceElement;
}
