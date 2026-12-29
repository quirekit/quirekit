import { applyTextPosition, applyTextScale } from "./scale/commands";
import { isUnderlineStyle } from "@quirekit/extension-underline";
import { resolveClassicHighlightToken } from "@classic/extensions/typography/highlight-palette";
import type { TextEffectChange } from "@quirekit/extension-text-style";
import type { TextEffect } from "./effects/types";
import { applyTextEffect } from "./effects/commands";
import { classicEditorSelectionPopupSuppressMeta } from "@classic/shell/components/selection-popup/suppression";
import { applyHiddenText } from "./hidden/commands";
import { applyCharacterGrid } from "./grid/commands";
import type { QuireEditor } from "@quirekit/core";

/** @param editor - Owner of the native formatting commands. @returns Selection-preserving inspector actions. */
export function classicTextCommands(editor: QuireEditor) {
  /** @param enabled - Direct override or inherited state. @returns Whether the complete grid edit is allowed. */
  function canSetCharacterGrid(enabled: boolean | null): boolean { return applyCharacterGrid(editor, enabled, true); }
  /** @param enabled - Direct override or inherited state. @returns Whether one reversible grid edit was accepted. */
  function setCharacterGrid(enabled: boolean | null): boolean { return canSetCharacterGrid(enabled) && applyCharacterGrid(editor, enabled); }
  /**
   * Applies a width change after checking the current selection's edit policies.
   * @param percentage - Width percentage or null to restore inheritance.
   * @returns Whether one atomic edit was accepted.
   */
  function setScale(percentage: number | null): boolean { return applyTextScale(editor, percentage, true) && applyTextScale(editor, percentage); }
  /** @param points - Signed offset in points, or null to restore inheritance. @returns Whether the edit was applied. */
  function setPosition(points: number | null): boolean { return applyTextPosition(editor, points, true) && applyTextPosition(editor, points); }
  /** @param enabled - Explicit hidden state. @returns Whether the complete edit is allowed without dispatch. */
  function canSetHidden(enabled: boolean): boolean { return applyHiddenText(editor, enabled, true); }
  /** @param enabled - Explicit hidden state. @returns Whether one independent format edit was accepted. */
  function setHidden(enabled: boolean): boolean { return canSetHidden(enabled) && applyHiddenText(editor, enabled); }
  /** @param effect - Requested checkbox. @param enabled - Explicit state. @returns Whether the full edit is admissible without dispatch. */
  function canSetEffect(effect: TextEffect, enabled: boolean): boolean { return applyTextEffect(editor, effect, enabled, true); }
  /** @param effect - Requested checkbox. @param enabled - Explicit state. @returns Whether one atomic edit was accepted. */
  function setEffect(effect: TextEffect, enabled: boolean): boolean { return canSetEffect(effect, enabled) && applyTextEffect(editor, effect, enabled); }
  /**
   * Changes parts of the WordArt effect. The selection popup stays away, as it would cover the text while a value is dragged.
   * @param change - Changed parts; the others stay as each run has them.
   */
  function changeWordArt(change: TextEffectChange): void {
    run(() => editor.chain().setMeta(classicEditorSelectionPopupSuppressMeta, true).changeTextEffect(change).run());
  }
  /** @param action - Native command invocation. @returns Whether it was accepted. */
  function run(action: () => boolean): boolean { return editor.isEditable && action(); }
  /** @param color - RGB or automatic. */
  function setColor(color: string | null): void { run(() => color === null ? editor.commands.unsetColor() : editor.commands.setColor(color)); }
  /** @param color - Palette color, or null to remove the direct highlight. */
  function setHighlight(color: string | null): void {
    const token = color === null ? null : resolveClassicHighlightToken(color);
    if (token !== undefined) run(() => token === null ? editor.commands.unsetHighlight() : editor.commands.setHighlight({ color: token }));
  }
  /** @param color - RGB or automatic. */
  function setUnderlineColor(color: string | null): void { run(() => editor.commands.setUnderline({ color })); }
  /** @param token - Validated UI style. */
  function setUnderline(token: string): void { if (isUnderlineStyle(token)) run(() => editor.commands.setUnderline({ underlineType: token })); }
  /** @param token - Exact emphasis token. */
  function setEmphasis(token: string | number | null | undefined): void {
    if (token === "none" || token === "dot" || token === "underDot" || token === "comma" || token === "circle") run(() => editor.commands.setEmphasisMark(token));
  }
  /** @param points - Finite field value in points. */
  function setSize(points: string | number | null | undefined): void {
    const number = Number(points);
    if (number >= 1 && number <= 300) run(() => editor.commands.setFontSize(`${number}pt`));
  }
  /** @param key - Effect field. @param enabled - Requested switch. */
  function setCase(key: 'allCaps' | 'smallCaps', enabled: boolean): void {
    run(() => key === 'allCaps' ? enabled ? editor.commands.setAllCaps() : editor.commands.unsetAllCaps()
      : enabled ? editor.commands.setSmallCaps() : editor.commands.unsetSmallCaps());
  }
  /** @param input - Signed point value. */
  function setSpacing(input: string): void { if (input.trim() && Number.isFinite(Number(input))) run(() => editor.commands.setLetterSpacing(`${Number(input)}pt`)); }
  return { changeWordArt, setScale, setPosition, run, setColor, setHighlight, setUnderlineColor, setUnderline, setEmphasis, setSize,
    canSetEffect, setEffect, canSetHidden, setHidden, canSetCharacterGrid, setCharacterGrid, setCase, setSpacing };
}
