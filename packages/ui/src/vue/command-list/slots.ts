import type { VNodeChild } from "vue";
import type { QuireKitCommandListItemSlotProps } from "../../components/command-list/types";

/** Public slots for one linear command menu. */
export interface QuireKitCommandListSlots {
  /** Optional leading icon or state mark. */
  readonly leading?: (
    props: QuireKitCommandListItemSlotProps
  ) => VNodeChild;
  /** Optional trailing shortcut or disclosure mark. */
  readonly trailing?: (
    props: QuireKitCommandListItemSlotProps
  ) => VNodeChild;
}
