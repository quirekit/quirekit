import type { Ref } from "vue";
export type * from "../../controls/overlay/types";

/** Product-owned document overlay and its scroll container. */
export interface EditorUIOverlayHost {
  /** Absolute positioning root inside document scroll content. */
  readonly host: Ref<HTMLElement | undefined>;
  /** Scroll and clipping owner. */
  readonly viewport: Ref<HTMLElement | undefined>;
}
