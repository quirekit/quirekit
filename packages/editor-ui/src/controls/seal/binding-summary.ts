import type { EditorSealBindingState, EditorSealLibraryAction } from "./types";

/**
 * @param state - Binding of one item.
 * @param locale - Product language.
 * @returns A short line for the item's card, such as "可签署 · 测试证书 · 张三".
 */
export function describeEditorSealBinding(state: EditorSealBindingState, locale: string): string {
  const zh = locale === "zh-CN";
  if (state.busy) return zh ? "正在绑定证书…" : "Binding certificate…";
  if (!state.bound) return zh ? "未绑定证书" : "No certificate";
  return [zh ? "可签署" : "Ready to sign", state.test ? (zh ? "测试证书" : "Test certificate") : undefined, state.holder,
    state.validTo && (zh ? `有效期至 ${state.validTo}` : `Valid to ${state.validTo}`)].filter(Boolean).join(" · ");
}

/**
 * @param state - Binding of one item.
 * @param options - Whether the host can bind and unbind now.
 * @param locale - Product language.
 * @returns The binding actions for the item's menu.
 */
export function editorSealBindingActions(state: EditorSealBindingState, options: { readonly canBind: boolean; readonly canUnbind: boolean; readonly disabled?: boolean },
  locale: string): EditorSealLibraryAction[] {
  const zh = locale === "zh-CN";
  return [
    ...(!state.bound && options.canBind ? [{ value: "bind", label: zh ? "绑定证书" : "Bind certificate", disabled: options.disabled }] : []),
    ...(options.canUnbind ? [{ value: "unbind", label: zh ? "解除绑定" : "Unbind certificate", disabled: options.disabled }] : [])
  ];
}
