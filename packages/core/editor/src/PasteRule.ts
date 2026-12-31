import {
  Fragment,
  Plugin,
  PluginKey,
  type EditorState as PMEditorState,
  type Node as PMNode
} from "@quirekit/pm";
import { QuireCommandManager } from "./CommandManager";
import type { QuireEditor } from "./Editor";
import { createChainableState } from "./helpers/createChainableState";
import { getHTMLFromFragment } from "./helpers/getHTMLFromFragment";
import type { ExtendedRegExpMatchArray } from "./InputRule";
import type {
  CanCommands,
  ChainedCommands,
  QuireRange,
  SingleCommands
} from "./types";
import { isRegExp } from "./utilities/isRegExp";
import { readPasteRuleSegments, type PasteRuleTextSegment } from "./pasteRules/segments";

/** Match object returned by function-based paste rule finders. */
export interface PasteRuleMatch {
  /** Start index of the matched text inside the pasted text. */
  readonly index: number;
  /** Full text matched by the finder. */
  readonly text: string;
  /** Optional replacement text that should appear as the second capture. */
  readonly replaceWith?: string;
  /** Optional native regexp match associated with this match. */
  readonly match?: RegExpMatchArray;
  /** Optional extension-owned metadata carried to the handler. */
  readonly data?: Readonly<Record<string, unknown>>;
}

/** Paste rule finder compatible with Tiptap regexp and function finders. */
export type PasteRuleFinder =
  | RegExp
  | ((
      text: string,
      event?: ClipboardEvent | null
    ) => readonly PasteRuleMatch[] | null | undefined);

/** Props passed to a paste rule handler. */
export interface PasteRuleHandlerProps {
  /** ProseMirror editor state used for the rule execution. */
  readonly state: PMEditorState;
  /** Document range covered by the matched pasted content. */
  readonly range: QuireRange;
  /** Match produced by the paste rule finder. */
  readonly match: ExtendedRegExpMatchArray;
  /** Single command helpers available to the rule. */
  readonly commands: SingleCommands;
  /** Creates a chainable command runner. */
  readonly chain: () => ChainedCommands;
  /** Creates command availability helpers. */
  readonly can: () => CanCommands;
  /** Clipboard event that triggered the paste rule, when available. */
  readonly pasteEvent: ClipboardEvent | null;
  /** Drag event that triggered the paste rule, when available. */
  readonly dropEvent: DragEvent | null;
}

/** Configuration object accepted by {@link PasteRule}. */
export interface PasteRuleConfig {
  /** Finder used to detect pasted text that should trigger the rule. */
  readonly find: PasteRuleFinder;
  /**
   * Handler called when the paste rule matches.
   *
   * @param props - Rule execution context.
   * @returns `null` to cancel the rule, otherwise void.
   */
  readonly handler: (props: PasteRuleHandlerProps) => void | null;
}

/** Tiptap-compatible paste rule definition. */
export class PasteRule {
  /** Finder used to detect pasted text that should trigger the rule. */
  readonly find: PasteRuleFinder;

  /** Handler called when the paste rule matches. */
  readonly handler: PasteRuleConfig["handler"];

  /**
   * Creates a paste rule.
   *
   * @param config - Finder and handler for the rule.
   */
  constructor(config: PasteRuleConfig) {
    this.find = config.find;
    this.handler = config.handler;
  }
}

/**
 * Creates a ProseMirror plugin that runs QuireKit paste rules.
 *
 * @param options - Editor and paste rules to bind.
 * @returns ProseMirror plugins that append paste-rule transforms.
 */
export function pasteRulesPlugin(options: {
  /** Editor that owns the paste rule command surface. */
  readonly editor: QuireEditor;
  /** Paste rules collected from installed extensions. */
  readonly rules: readonly PasteRule[];
}): Plugin[] {
  const { editor, rules } = options;

  if (rules.length === 0) {
    return [];
  }

  return [
    new Plugin({
      key: new PluginKey("pasteRules"),
      appendTransaction(transactions, oldState, state) {
        const trigger = getPasteRuleTrigger(transactions, oldState, state);

        if (!trigger) {
          return undefined;
        }

        const transaction = state.tr;
        const chainableState = createChainableState({ state, transaction });
        const segments = readPasteRuleSegments(state.doc, trigger.from, trigger.to);
        let handled = false;

        for (const rule of rules) {
          handled = runPasteRule({
            editor,
            state: chainableState,
            segments,
            rule,
            pasteEvent: trigger.pasteEvent,
            dropEvent: trigger.dropEvent
          }) || handled;
        }

        return handled && transaction.steps.length > 0 ? transaction : undefined;
      }
    })
  ];
}

/**
 * Runs one paste rule against a pasted text range.
 *
 * @param options - Paste rule execution options.
 * @returns Whether the rule accepted all of its matches.
 */
function runPasteRule(options: {
  /** Editor that owns commands exposed to rule handlers. */
  readonly editor: QuireEditor;
  /** Chainable editor state backed by the appended transaction. */
  readonly state: PMEditorState;
  /** Contiguous text runs of the changed range, in positions before any rule ran. */
  readonly segments: readonly PasteRuleTextSegment[];
  /** Paste rule to execute. */
  readonly rule: PasteRule;
  /** Clipboard event associated with the paste, when available. */
  readonly pasteEvent: ClipboardEvent | null;
  /** Drag event associated with the drop, when available. */
  readonly dropEvent: DragEvent | null;
}): boolean {
  const { editor, state, segments, rule, pasteEvent, dropEvent } = options;
  const commandManager = new QuireCommandManager({ editor, state });
  let accepted = true;
  let handled = false;

  for (const segment of segments) {
    for (const match of pasteRuleMatcherHandler(segment.text, rule.find, pasteEvent)) {
      if (typeof match.index !== "number") {
        continue;
      }

      // Earlier matches of this paste already changed the document; positions start in the pasted state.
      const start = segment.from + match.index;
      const result = rule.handler({
        state,
        range: { from: state.tr.mapping.map(start), to: state.tr.mapping.map(start + match[0].length) },
        match,
        commands: commandManager.commands,
        chain: commandManager.chain,
        can: commandManager.can,
        pasteEvent,
        dropEvent
      });

      handled = true;
      accepted = accepted && result !== null;
    }
  }

  return handled && accepted;
}

/**
 * Resolves whether a transaction set should run paste rules.
 *
 * @param transactions - Transactions applied by ProseMirror.
 * @param oldState - State before the transactions.
 * @param state - State after the transactions.
 * @returns Paste trigger data or undefined when rules should not run.
 */
function getPasteRuleTrigger(
  transactions: readonly { getMeta(key: string): unknown }[],
  oldState: PMEditorState,
  state: PMEditorState
):
  | {
      /** Start position of the changed range. */
      readonly from: number;
      /** End position of the changed range. */
      readonly to: number;
      /** Clipboard event associated with the paste, when available. */
      readonly pasteEvent: ClipboardEvent | null;
      /** Drag event associated with the drop, when available. */
      readonly dropEvent: DragEvent | null;
    }
  | undefined {
  const simulatedPaste = transactions[0]?.getMeta("applyPasteRules") as
    | { readonly from: number; readonly text: string | PMNode | Fragment }
    | undefined;
  const isPaste = transactions.some((transaction) => transaction.getMeta("uiEvent") === "paste");
  const isDrop = transactions.some((transaction) => transaction.getMeta("uiEvent") === "drop");

  if (!simulatedPaste && !isPaste && !isDrop) {
    return undefined;
  }

  // Rules match the changed document range; the inserted content's own serialization only feeds the event.
  const from = oldState.doc.content.findDiffStart(state.doc.content);
  const to = oldState.doc.content.findDiffEnd(state.doc.content);

  if (typeof from !== "number" || !to || from === to.b) {
    return undefined;
  }

  return {
    from,
    to: to.b,
    pasteEvent: simulatedPaste ? createSyntheticClipboardEvent(simulatedPaste.text, state) : null,
    dropEvent: null
  };
}

/**
 * Matches pasted text using a Tiptap-compatible paste rule finder.
 *
 * @param text - Pasted text to scan.
 * @param find - RegExp or function finder.
 * @param event - Clipboard event associated with the paste.
 * @returns RegExp-like matches.
 */
function pasteRuleMatcherHandler(
  text: string,
  find: PasteRuleFinder,
  event: ClipboardEvent | null
): ExtendedRegExpMatchArray[] {
  if (isRegExp(find)) {
    return [...text.matchAll(find)] as ExtendedRegExpMatchArray[];
  }

  const matches = find(text, event) ?? [];

  return matches.map((pasteRuleMatch) => {
    const result = [pasteRuleMatch.text] as ExtendedRegExpMatchArray;
    result.index = pasteRuleMatch.index;
    result.input = text;

    if (pasteRuleMatch.data) {
      Object.defineProperty(result, "data", { value: pasteRuleMatch.data });
    }

    if (pasteRuleMatch.replaceWith) {
      if (!pasteRuleMatch.text.includes(pasteRuleMatch.replaceWith)) {
        console.warn(
          '[quirekit warn]: "pasteRuleMatch.replaceWith" must be part of "pasteRuleMatch.text".'
        );
      }

      result.push(pasteRuleMatch.replaceWith);
    }

    return result;
  });
}

/**
 * Serializes simulated paste content to text used by paste-rule matching.
 *
 * @param content - Simulated paste content.
 * @param state - State whose schema should serialize nodes.
 * @returns Text or HTML-like text for matching.
 */
function serializePasteRuleContent(
  content: string | PMNode | Fragment,
  state: PMEditorState
): string {
  return typeof content === "string"
    ? content
    : getHTMLFromFragment(Fragment.from(content), state.schema);
}

/**
 * Creates a best-effort clipboard event for simulated paste rules.
 *
 * @param content - Simulated paste content.
 * @param state - State whose schema serializes nodes.
 * @returns Clipboard event when the runtime can create one.
 */
function createSyntheticClipboardEvent(content: string | PMNode | Fragment, state: PMEditorState): ClipboardEvent | null {
  if (typeof ClipboardEvent === "undefined") {
    return null;
  }

  try {
    const event = new ClipboardEvent("paste");
    event.clipboardData?.setData("text/plain", serializePasteRuleContent(content, state));

    return event;
  } catch {
    return null;
  }
}
