import type { InjectionKey, ShallowRef } from "vue";

/** Footer of the bottom sheet a popup body is shown in. */
export interface ToolbarSheetContext {
  /** Element that receives the body's own actions once the footer is mounted. */
  readonly footer: Readonly<ShallowRef<HTMLElement | null>>;
  /** Marks the body as an unconfirmed draft. @returns Releases the mark. */
  readonly draft: () => () => void;
}

/** Bottom sheet around a popup body; absent in anchored popovers. */
export const toolbarSheetFooterKey: InjectionKey<ToolbarSheetContext> = Symbol("QuireToolbarSheet");
