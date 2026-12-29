import {
  isAtParentEdge,
  Extension,
  type CommandProps
} from "@quirekit/core";
import { WordResources } from "@quirekit/classic-paragraph-model";
import { createWordNumberingCommands } from "./commands";
import { createWordNumberingInputRules, WordNumberingBackspace } from "./input";
import { createWordNumberingFormattingProvider } from "./formatting-provider";
import { wordNumberingViewEventHandlers } from "./interaction";
import { createDefaultWordNumberingRegistry, resolveWordParagraphNumbering } from "./model";
import { defaultWordNumberingParagraphTypes } from "./selection";
import { createBuiltinWordNumberingPresets } from "./presets";
import { createWordNumberingResources } from "./model/resources";
import { splitWordParagraphNumbering } from "./model/split";
import { wordNumberingAiCapabilities } from "./ai/facts";
import { createWordNumberingClipboardPlugin } from "./clipboard/plugin";

/** Options for Word numbering schema, commands, and input behavior. */
export interface WordNumberingOptions {
  /** Paragraph-like node names that receive flat numbering references. */
  readonly types: readonly string[];
}

/** Flat Word-compatible paragraph numbering extension. */
export const WordNumbering = Extension.create<WordNumberingOptions>({
  name: "wordNumbering",
  keyboardShortcutPriority: 900,

  addOptions() {
    return { types: defaultWordNumberingParagraphTypes };
  },

  addGlobalAttributes() {
    return [
      {
        types: ["doc"],
        attributes: {
          // An empty table, not null: undoing the first entry writes this back, and writing null would remove what others add meanwhile.
          wordNumberingRegistry: { default: createDefaultWordNumberingRegistry(), rendered: false }
        }
      },
      {
        types: [...this.options.types],
        attributes: {
          wordNumbering: {
            default: null,
            rendered: false,
            keepOnSplit: true,
            splitValue: splitWordParagraphNumbering
          }
        }
      }
    ];
  },

  addExtensions() {
    return [WordNumberingBackspace.configure({ types: this.options.types }), WordResources];
  },

  /** @returns The lists of its paragraphs. */
  addWordResources() {
    return createWordNumberingResources(this.options.types);
  },

  addCommands() {
    return {
      ...createWordNumberingCommands(this.options.types)
    };
  },

  addFormattingProviders() {
    return [createWordNumberingFormattingProvider(this.options.types)];
  },

  addAiCapabilities() {
    return wordNumberingAiCapabilities;
  },

  addWordNumberingPresets() {
    return createBuiltinWordNumberingPresets();
  },

  addInputRules() {
    return createWordNumberingInputRules();
  },

  /** @returns Numbering-owned HTML for copied lists and for lists pasted from other applications. */
  addProseMirrorPlugins() {
    return [createWordNumberingClipboardPlugin(this.options.types)];
  },

  addKeyboardShortcuts() {
    return {
      Tab: (context: CommandProps) =>
        isWordListLevelTabPosition(context) && context.commands.increaseWordListLevel(),
      "Shift-Tab": (context: CommandProps) =>
        isWordListLevelTabPosition(context) && context.commands.decreaseWordListLevel(),
      "Mod-Shift-7": ({ commands }: CommandProps) => commands.toggleWordOrderedList(),
      "Mod-Shift-8": ({ commands }: CommandProps) => commands.toggleWordBulletList(),
      Enter: (context: CommandProps) => handleEmptyWordListEnter(context)
    };
  },

  viewEventHandlers: wordNumberingViewEventHandlers
});

/**
 * Applies the Word-compatible empty-item Enter state transition.
 *
 * Empty nested items return one level at a time. An empty root item exits the
 * list. Non-empty items fall through to the ordinary paragraph split command.
 *
 * @param context - Keymap-owned command context and shared transaction.
 * @returns Whether the empty-list transition consumed Enter.
 */
function handleEmptyWordListEnter(
  context: CommandProps
): boolean {
  const parent = context.tr.selection.$from.parent;
  const numbering = resolveWordParagraphNumbering(parent.attrs.wordNumbering);
  if (
    !parent.isTextblock
    || parent.content.size !== 0
    || numbering === null
  ) {
    return false;
  }
  return numbering.level > 0
    ? context.commands.decreaseWordListLevel()
    : context.commands.clearWordList();
}

/**
 * Reports whether Tab changes list levels rather than inserting a tab character.
 *
 * Word changes the level only at the start of a paragraph or across paragraphs.
 *
 * @param context - Keyboard command context.
 * @returns Whether the selection starts a paragraph or spans several.
 */
function isWordListLevelTabPosition(context: CommandProps): boolean {
  const { $from, $to } = context.state.selection;
  return isAtParentEdge($from, "start") || !$from.sameParent($to);
}
