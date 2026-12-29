import { classicGroups } from "../../preset/builtin/contributions/structure";
import { Extension, type AnyCommands } from "@quirekit/core";
import { classicFormattingMarks } from "../formatting/marks";
import type { ClassicEditorFormattingOptions } from "../types";
import { Bold, Italic } from "@quirekit/starter-kit";

/** @param bold Bold mark with optional presentation hooks.
 * @param italic Italic mark with optional presentation hooks.
 * @param adapters Other formatting marks owned by the mounted host.
 * @returns Formatting in canonical mark order with one owner for each inherited toggle.
 */
export function createClassicFormatting(bold = Bold, italic = Italic,
  adapters: Omit<NonNullable<Parameters<typeof classicFormattingMarks>[1]>, "bold" | "italic"> = {}) {
  const ClassicEditorTextStyleBold = bold.extend({
    /**
     * Leaves the inheritance-aware TextStyle command as the only toggle owner.
     *
     * @returns Parent Bold commands without its duplicate toggle factory.
     */
    addCommands() {
      return omitParentCommand(this.parent, "toggleBold");
    }
  });
  const ClassicEditorTextStyleItalic = italic.extend({
    /**
     * Leaves the inheritance-aware TextStyle command as the only toggle owner.
     *
     * @returns Parent Italic commands without its duplicate toggle factory.
     */
    addCommands() {
      return omitParentCommand(this.parent, "toggleItalic");
    }
  });

  /** Classic formatting assembly that owns the shared group and product-aware typography. */
  return Extension.create<ClassicEditorFormattingOptions>({
    name: "classicEditorFormatting",

    /**
     * Creates enabled-by-default formatting options.
     *
     * @returns Default options for Classic Marks and direct font family.
     */
    addOptions() {
      return {
        bold: {},
        doubleStrike: {},
        italic: {},
        highlight: {},
        underline: {},
        strike: {},
        superscript: {},
        subscript: {},
        textStyle: {},
        fontFamily: {},
        fontSize: {},
        letterSpacing: {},
        language: {},
        color: {},
        backgroundColor: {},
      };
    },

    /**
     * Creates the enabled Classic formatting and typography variants.
     *
     * @returns Ordered formatting Marks and direct-family behavior.
     */
    addExtensions() {
      return classicFormattingMarks(this.options, {
        bold: this.options.textStyle === false ? bold : ClassicEditorTextStyleBold,
        italic: this.options.textStyle === false ? italic : ClassicEditorTextStyleItalic,
        ...adapters
      });
    },

    /**
     * Creates the shared formatting group when at least one Mark is enabled.
     *
     * @returns Formatting ribbon group or an empty list.
     */
    addRibbonGroups() {
      if (
        this.options.bold === false
        && this.options.doubleStrike === false
        && this.options.italic === false
        && this.options.highlight === false
        && this.options.underline === false
        && this.options.strike === false
        && this.options.superscript === false
        && this.options.subscript === false
        && (
          this.options.textStyle === false
          || (
            this.options.fontFamily === false
            && this.options.fontSize === false
            && this.options.letterSpacing === false
            && this.options.color === false
            && this.options.backgroundColor === false
          )
        )
      ) {
        return [];
      }
      return [classicGroups.text];
    }
  });
}

/**
 * Removes one duplicate command from an extended semantic mark.
 *
 * Tiptap command aggregation overwrites duplicate keys instead of composing
 * fallbacks, so an assembly that installs TextStyle must expose one owner for
 * each standard toggle name.
 *
 * @param parent - Bound parent `addCommands` factory supplied by extension resolution.
 * @param name - Duplicate command name omitted from the returned map.
 * @returns Remaining parent commands in their original declaration order.
 */
function omitParentCommand(parent: unknown, name: string): AnyCommands {
  const commands = typeof parent === "function"
    ? (parent as () => AnyCommands)()
    : {};
  const { [name]: _omitted, ...remaining } = commands;
  return remaining;
}
