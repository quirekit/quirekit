import type { UserShortcuts } from "@unocss/core";

/** 就地编辑公开 anatomy。 */
export const editableRecipeCatalog = Object.freeze([
  "qk-editable", "qk-editable__label", "qk-editable__row", "qk-editable__area",
  "qk-editable__preview", "qk-editable__input", "qk-editable__controls", "qk-editable__action", "qk-editable__message"
]);

/** 就地编辑预览、输入与明确提交操作的样式。 */
export const editableShortcuts = [
  ["qk-editable", [
    "grid min-w-0 gap-qk-inline-tight text-qk-compact leading-qk-compact text-qk-text-primary",
    // Plain text starts at the field edge. Its input frame extends outwards, so the first letter stays in place.
    "[&[data-variant=plain]_[data-part=preview]]:w-fit [&[data-variant=plain]_[data-part=preview]]:max-w-full [&[data-variant=plain]_[data-part=preview]]:border-x-0 [&[data-variant=plain]_[data-part=preview]]:px-0",
    "[&[data-variant=plain]_[data-part=preview]:hover]:bg-transparent [&[data-variant=plain]_[data-part=preview]:not([data-interactive])]:[outline:none]",
    "[&[data-variant=plain]_[data-part=preview]:not([data-interactive])]:bg-transparent [&[data-variant=plain]_[data-part=preview]:not([data-interactive])]:after:content-none",
    "[&[data-variant=plain]_[data-part=input]]:px-1 [&[data-variant=plain]_[data-part=input]]:-ms-[5px] [&[data-variant=plain]_[data-part=input]]:w-[calc(100%+5px)]",
    "[&[data-variant=plain]_[data-autoresize]>[data-part=input]]:-me-[5px] [&[data-variant=plain]_[data-autoresize]>[data-part=input]]:w-[calc(100%+10px)]"
  ], { layer: "qk-recipes" }],
  ["qk-editable__label", "text-qk-text-secondary font-medium data-[hidden]:sr-only", { layer: "qk-recipes" }],
  // Only the built-in edit trigger shares a hover surface with actionable text.
  ["qk-editable__row", [
    "flex min-w-0 max-w-full items-center gap-qk-inline rounded-qk-control data-[preview]:w-fit data-[preview]:gap-0",
    "[&[data-preview=inline]_[data-part=preview]]:pe-0",
    "[[data-variant=block]_&[data-preview=inline]:has([data-interactive]):hover]:bg-qk-surface-hover",
    "[[data-variant=block]_&[data-preview=inline]:has([data-interactive]):hover_[data-part=edit-trigger]]:text-qk-action-text"
  ], { layer: "qk-recipes" }],
  ["qk-editable__area", "min-w-0 max-w-full flex-1 data-[autoresize]:flex-initial", { layer: "qk-recipes" }],
  ["qk-editable__preview", [
    "block box-border min-w-0 h-8 overflow-hidden whitespace-nowrap text-ellipsis [&[hidden]]:hidden rounded-qk-control border border-transparent px-2 py-0 leading-[30px]",
    "data-[interactive]:cursor-text data-[interactive]:hover:bg-qk-surface-hover focus-visible:[outline:none] focus-visible:bg-qk-surface-hover",
    "data-[disabled]:cursor-not-allowed data-[disabled]:text-qk-text-disabled [&[data-placeholder-shown]:not([data-disabled])]:text-qk-text-placeholder"
  ], { layer: "qk-recipes" }],
  ["qk-editable__input", "box-border min-w-0 w-full h-8 rounded-qk-control border border-qk-border-focus bg-qk-surface-page px-2 py-0 leading-[30px] text-inherit text-qk-text-primary placeholder:text-qk-text-placeholder placeholder:opacity-100 disabled:placeholder:text-qk-text-disabled disabled:text-qk-text-disabled [outline:none] data-[invalid]:border-qk-danger-border", { layer: "qk-recipes" }],
  ["qk-editable__controls", "flex shrink-0 items-center gap-1", { layer: "qk-recipes" }],
  ["qk-editable__action", [
    "grid size-8 shrink-0 place-items-center rounded-qk-control border-0 bg-transparent p-0 text-qk-icon-secondary cursor-pointer",
    "enabled:hover:bg-qk-surface-hover enabled:hover:text-qk-icon-primary focus-visible:[outline:none] focus-visible:bg-qk-surface-hover disabled:cursor-not-allowed disabled:text-qk-icon-disabled",
    "data-[part=edit-trigger]:w-6.5 [&[data-part=edit-trigger]>.qk-icon]:size-3.5 data-[part=edit-trigger]:enabled:hover:text-qk-action-text",
    // The visible 24px square follows the text by 4px. Touch layouts enlarge only the transparent button around it.
    "[[data-variant=plain]_&[data-part=edit-trigger]]:relative [[data-variant=plain]_&[data-part=edit-trigger]]:isolate [[data-variant=plain]_&[data-part=edit-trigger]]:w-7 [[data-variant=plain]_&[data-part=edit-trigger]]:justify-items-start [[data-variant=plain]_&[data-part=edit-trigger]]:ps-[9px] [[data-variant=plain]_&[data-part=edit-trigger]]:bg-transparent",
    "[[data-variant=plain]_&[data-part=edit-trigger]]:before:absolute [[data-variant=plain]_&[data-part=edit-trigger]]:before:-z-1 [[data-variant=plain]_&[data-part=edit-trigger]]:before:start-1 [[data-variant=plain]_&[data-part=edit-trigger]]:before:top-[calc(50%-12px)] [[data-variant=plain]_&[data-part=edit-trigger]]:before:size-6 [[data-variant=plain]_&[data-part=edit-trigger]]:before:rounded-qk-control [[data-variant=plain]_&[data-part=edit-trigger]]:before:content-empty",
    "[[data-variant=plain]_&[data-part=edit-trigger]:is(:hover:enabled,:focus-visible)]:before:bg-qk-surface-hover [[data-variant=plain]_&[data-part=edit-trigger]:is(:hover:enabled,:focus-visible)]:bg-transparent"
  ], { layer: "qk-recipes" }],
  ["qk-editable__message", "m-0 text-qk-helper leading-qk-helper text-qk-text-tertiary data-[invalid]:text-qk-danger-foreground", { layer: "qk-recipes" }]
] satisfies UserShortcuts;
