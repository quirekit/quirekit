import { Extension, type QuireAnyExtension } from "@quirekit/core";
import { classicDocumentBase } from "../document";
import { BlockInteraction } from "@quirekit/extensions";
import { ClassicEditorBlockquote } from "../blockquote";
import { ClassicEditorClipboard } from "../clipboard/extension";
import { ClassicEditorCode } from "../formatting/code";
import { ClassicEditorFormattingTools } from "../formatting-tools";
import { ClassicEditorHistoryControls, ClassicEditorUndoRedo } from "../history";
import type { ClassicEditorKitOptions } from "../types";
import { HorizontalRule } from "@quirekit/extension-horizontal-rule";
import { TextCase } from "@quirekit/extensions";
import { ClassicSearchModel } from "../search/model";
import { createClassicFormatting } from "./formatting";

/** @param formatting Formatting marks and their shared command ownership.
 * @param rule Horizontal rule with optional gallery.
 * @param search Search commands with optional panel.
 * @param textCase Case commands with optional ribbon.
 * @returns The ordered Classic extension kit for this host.
 */
export function createClassicKit(
  formatting = createClassicFormatting(), rule = HorizontalRule, search = ClassicSearchModel, textCase = TextCase
) {
  return Extension.create<ClassicEditorKitOptions>({
    name: "classicEditorKit",

    /**
     * Creates default options compatible with StarterKit.
     *
     * @returns Empty overrides; StarterKit defaults remain authoritative.
     */
    addOptions() {
      return {};
    },

    /**
     * Composes product-neutral StarterKit children with Classic-aware replacements.
     *
     * @returns Ordered generic capability and product-adapter extensions.
     */
    addExtensions() {
      const extensions: QuireAnyExtension[] = [classicDocumentBase(this.options)];

      if (this.options.blockquote !== false) extensions.push(ClassicEditorBlockquote.configure(this.options.blockquote ?? {}));

      if (this.options.code !== false) extensions.push(ClassicEditorCode.configure(this.options.code ?? {}));

      if (
        this.options.bold !== false
        || this.options.doubleStrike !== false
        || this.options.highlight !== false
        || this.options.italic !== false
        || this.options.strike !== false
        || this.options.underline !== false
        || this.options.superscript !== false
        || this.options.subscript !== false
        || this.options.textStyle !== false
      ) {
        extensions.push(formatting.configure({
          bold: this.options.bold ?? {},
          doubleStrike: this.options.doubleStrike ?? {},
          italic: this.options.italic ?? {},
          highlight: this.options.highlight ?? {},
          strike: this.options.strike ?? {},
          underline: this.options.underline ?? {},
          superscript: this.options.superscript ?? {},
          subscript: this.options.subscript ?? {},
          textStyle: this.options.textStyle ?? {},
          fontFamily: this.options.textStyle === false
            ? false
            : (this.options.fontFamily ?? {}),
          fontSize: this.options.textStyle === false
            ? false
            : (this.options.fontSize ?? {}),
          letterSpacing: this.options.textStyle === false
            ? false
            : (this.options.letterSpacing ?? {}),
          language: this.options.textStyle === false
            ? false
            : (this.options.language ?? {}),
          color: this.options.textStyle === false
            ? false
            : (this.options.color ?? {}),
          backgroundColor: this.options.textStyle === false
            ? false
            : (this.options.backgroundColor ?? {})
        }));
      }
      if (this.options.formatting !== false) {
        extensions.push(ClassicEditorFormattingTools.configure(
          this.options.formatting ?? {}
        ));
      }
      if (this.options.horizontalRule !== false) {
        extensions.push(rule.configure(
          this.options.horizontalRule ?? {}
        ));
      }
      if (this.options.search !== false) {
        extensions.push(search.configure(this.options.search ?? {}));
      }
      if (this.options.historyExtension) {
        extensions.push(this.options.historyExtension, ClassicEditorHistoryControls);
      } else if (this.options.undoRedo !== false) {
        extensions.push(ClassicEditorUndoRedo.configure(this.options.undoRedo ?? {}));
      }
      if (this.options.textCase !== false) {
        extensions.push(textCase.configure(this.options.textCase ?? {}));
      }
      if (this.options.clipboard !== false) {
        extensions.push(ClassicEditorClipboard.configure(this.options.clipboard ?? {}));
      }
      if (this.options.blockInteraction !== false) extensions.push(BlockInteraction.configure(this.options.blockInteraction ?? {}));
      return extensions;
    }
  });
}
