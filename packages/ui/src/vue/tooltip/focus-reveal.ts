import type { InjectionKey } from "vue";
import type { TooltipFocusPolicy } from "./types";

/** Shares reactive root settings without introducing another visibility state. */
export const tooltipFocusPolicyKey: InjectionKey<TooltipFocusPolicy> = Symbol("tooltip-focus-policy");
