import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { localizeBlockEntries, translateBlockText } from "../localization/text";
import { blockCodeLanguages } from "./languages";
import { codeDisplayOptions, codeDisplayPatch } from "./options";
import type { BlockCodeState, BlockCodeSurface } from "./types";

/**
 * @param surface - Live NodeView, including its stale-target and permission checks.
 * @param state - Header snapshot. Code text never passes through this projection.
 * @param locale - Current control language.
 * @returns The same language choices, settings and action outcomes for both frameworks.
 */
export function blockCodeHeader(surface: BlockCodeSurface, state: BlockCodeState, locale: string) {
  const suffix = "（纯文本显示）";
  const languages = blockCodeLanguages(state.language).map(item => ({
    ...item, label:item.label.replace(suffix, translateBlockText(locale, suffix))
  }));
  const permission = {disabled:state.readOnly,disabledReason:"阅读模式下不能修改代码设置"};
  const controls: readonly QuireKitToolbarEntry[] = [
    { ...permission, value:"wrap", kind:"toggle", icon:"wrapText", label:"自动换行", pressed:state.wrap,
      tooltip:state.wrap ? "自动换行（已开启）" : "自动换行（已关闭）" },
    { ...permission, value:"settings", kind:"menu", trigger:"disclosure", indicator:false,
      icon:"slidersHorizontal", label:"代码设置", items:codeDisplayOptions(state) }
  ];
  return {
    language: `language:${state.language}`,
    languages: localizeBlockEntries(locale, languages),
    controls: localizeBlockEntries(locale, controls),
    /** @param value - Public grammar option. @returns A message key if the retained node was replaced. */
    select(value: string): string {
      return surface.setLanguage(value.slice("language:".length)) ? "" : "代码块已变化，请重新选择";
    },
    /** @param value - A menu or toolbar command. @returns A message key for a discarded change. */
    configure(value: string): string {
      const patch = codeDisplayPatch(value, state);
      return !patch || surface.setDisplay(patch) ? "" : "代码块已变化，请重新设置";
    }
  };
}
