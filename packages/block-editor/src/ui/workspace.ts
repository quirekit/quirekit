import type { Editor } from "@quirekit/core";
import type { CharacterCountStorage } from "@quirekit/extensions";
import { createTheme, type QuireKitTheme } from "@quirekit/ui";
import { translateBlockText } from "../localization/text";
import { readBlockEditorLocale } from "../localization/runtime";

/**
 * Makes blank space below the document continue the canonical text input.
 * @param editor - Document owner.
 * @param host - Retained HTML boundary.
 * @param event - A direct pointer press on product-owned blank space.
 */
export function focusBlockEnd(editor: Editor, host: HTMLElement | null | undefined, event: PointerEvent): void {
  const doc = editor.state.doc;
  if (!editor.isEditable || !host || event.defaultPrevented || event.button !== 0
    || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
  const last = doc.lastChild;
  const element = last && editor.view.nodeDOM?.(doc.content.size - last.nodeSize);
  if (!last || !(element instanceof HTMLElement)) return;
  // Only the text column below its final block belongs to continuation. The
  // mounted View and embedded controls retain all other pointer ownership.
  const column = host.getBoundingClientRect();
  if (event.clientX < column.left || event.clientX > column.right
    || event.clientY < element.getBoundingClientRect().bottom) return;
  event.preventDefault();
  if (last.type.name === "paragraph") editor.commands.focus("end");
  else editor.chain().closeHistory().insertContentAt(doc.content.size, { type: "paragraph" }).focus("end").run();
}

/**
 * @param base - Theme inherited from the host.
 * @param scheme - Per-workspace override.
 * @returns Palette with the host's source colors and profile preserved.
 */
export function blockWorkspaceTheme(base: QuireKitTheme | undefined, scheme: "dark" | "light") {
  if (base?.scheme === scheme) return base;
  if (!base) return createTheme({ scheme });
  const palette = createTheme({ scheme, profile: base.profile, sources: base.sources });
  return { ...base, scheme: palette.scheme, color: palette.color, scales: palette.scales, alphaScales: palette.alphaScales, elevation: palette.elevation };
}

/** @param editor - Active profile. @returns Localized totals computed only on explicit request. */
export function blockStatistics(editor: Editor): string {
  const counter = editor.storage.characterCount as CharacterCountStorage | undefined;
  return counter ? translateBlockText(readBlockEditorLocale(editor), "{characters} 字符 · {words} 词", {
    characters: counter.characters(), words: counter.words()
  }) : translateBlockText(readBlockEditorLocale(editor), "未启用字数统计");
}

/** @param wide - Expanded content. @param focused - Chrome visibility. @returns Localizable view commands. */
export function blockViewMenu(wide: boolean, focused: boolean) {
  return [{ value: "width", label: wide ? "标准宽度" : "宽版", icon: "expand" },
    { value: "focus", label: focused ? "退出专注" : "专注模式", icon: "scan" }];
}

/** @param locale - Current UI language. @param editable - Effective document permission. @returns Name, icon and action of the mode toggle. */
export function blockModeControl(locale: string, editable: boolean) {
  const label = translateBlockText(locale, editable ? "编辑模式" : "只读模式");
  const action = translateBlockText(locale, editable ? "切换为只读" : "切换为编辑");
  return { label, icon: editable ? "edit" : "bookOpen", tooltip: `${label} · ${action}` } as const;
}

/** @param locale - Current UI language. @returns Language choices without replacing the active document. */
export function blockLanguageMenu(locale: string) {
  return [
    { value:"zh-CN", label:translateBlockText(locale,"简体中文"), icon:locale === "zh-CN" ? "check" : "languages" },
    { value:"en", label:"English", icon:locale === "en" ? "check" : "languages" }
  ] as const;
}

/** Shared wordmark drawing in the Block identity tile. */
export const blockBrand = {
  viewBox: "-.45 -.45 13 13",
  text: "M4.4 5.05H7.7M4.4 7.05H6.95",
  outline: "M2.15 2.15H7.7a2.25 2.25 0 0 1 2.25 2.25v5.55H4.4a2.25 2.25 0 0 1-2.25-2.25v-5.55Z",
  nib: "M8.13 10.65C9.87 10.59 11.38 11.21 12.61 12.61C11.21 11.38 10.59 9.87 10.65 8.13Z"
} as const;

/**
 * Observes the workspace box, including embeds, and the owning window's primary pointer.
 * @param shell - Mounted editor surface.
 * @param layout - Compact chrome, touch toolbar and persistent side-panel availability.
 * @param outline - Initial visibility or automatic close upon leaving the wide layout.
 * @returns Release for both subscriptions.
 */
export function observeBlockWorkspace(shell: HTMLElement, layout: (compact: boolean, touchToolbar: boolean, wide: boolean) => void, outline: (open: boolean) => void) {
  const pointer = shell.ownerDocument.defaultView?.matchMedia?.("(pointer: coarse)");
  let wide: boolean | undefined;
  let width = shell.getBoundingClientRect().width;
  /** The selection toolbar is always compact on narrow hosts. Mouse users retain the full scrollable main ribbon. */
  function publish(): void {
    const compact = width <= 620;
    const next = width >= 900;
    layout(compact, compact && !!pointer?.matches, next);
    if (wide === undefined || (wide && !next)) outline(next);
    wide = next;
  }
  const observer = new ResizeObserver(([entry]) => {
    if (entry) { width = entry.contentRect.width; publish(); }
  });
  publish();
  observer.observe(shell);
  pointer?.addEventListener("change", publish);
  return () => { observer.disconnect(); pointer?.removeEventListener("change", publish); };
}
