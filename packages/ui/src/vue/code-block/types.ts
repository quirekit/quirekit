import type { HTMLAttributes } from "vue";

export type * from "../../components/code-block/types";

/** Theme ownership for custom actions that render portalled content. */
export interface QuireKitCodeBlockActionsSlotProps {
  /** Pass to a popup's contentProps to retain this block's explicit color scheme. */
  readonly contentProps: HTMLAttributes & {
    /** Explicit scheme consumed by portalled highlighter or control content. */
    readonly "data-qk-scheme"?: "light" | "dark";
  };
}
