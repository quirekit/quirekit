import { translateBlockText } from "../localization/text";
import { blockContainerKinds, blockContainerLabels, blockContainerColors } from "./attributes";
import type { BlockContainerAttributes, BlockContainerDraft, BlockContainerKind, BlockContainerTarget } from "./types";

/** @param target - The exact source used for apply. @returns Only mutable presentation fields, never identity or content. */
export function blockContainerDraft(target: BlockContainerTarget): BlockContainerDraft {
  const {kind, title, emoji, color, textColor} = target.node.attrs as BlockContainerAttributes;
  return {kind, title, emoji, color, textColor};
}

/** @param locale - Active UI language. @returns Shared style choices, colors and title hint for an open draft. */
export function blockContainerForm(locale: string) {
  const names = {orange:"橙色", red:"红色", green:"绿色", blue:"蓝色", purple:"紫色", gray:"灰色"};
  const kinds = blockContainerKinds.map(value => ({value,label:translateBlockText(locale,blockContainerLabels[value])}));
  const backgrounds = blockContainerColors.map(value => ({value,label:translateBlockText(locale,"{color}背景",{color:translateBlockText(locale,names[value])})}));
  const inks = [{value:"default",label:translateBlockText(locale,"默认文字")},
    ...blockContainerColors.map(value => ({value,label:translateBlockText(locale,"{color}文字",{color:translateBlockText(locale,names[value])})}))];
  /** @param kind - Currently selected style. @returns The actual fallback title when the authored title is empty. */
  function placeholder(kind: BlockContainerKind): string {
    return translateBlockText(locale,"输入标题，留空显示“{title}”",{title:translateBlockText(locale,blockContainerLabels[kind])});
  }
  return {kinds, backgrounds, inks, placeholder};
}
