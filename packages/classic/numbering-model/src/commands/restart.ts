import type { CommandProps, CommandSpec } from "@quirekit/core";
import type {
  RestartWordNumberingAtPositionOptions,
  RestartWordNumberingOptions,
  WordNumberingAtPositionOptions,
  WordNumberingSequenceActionState
} from "../types";
import { resolveWordNumberingListId, resolveWordNumberingRegistry, resolveWordParagraphNumbering } from "../model";
import { readWordNumberingSequenceActionState } from "../selection";
import { moveWordNumberingSequence, startWordNumberingSequence } from "./sequence-start";
import { relinkWordNumberingSequenceTail } from "./sequence-tail";
import { collectWordNumberingCommandTargets } from "./targets";

/**
 * Creates restart or continue commands for selected numbered paragraphs.
 *
 * @param mode - Start the numbers again or count on.
 * @param paragraphTypes - Registered paragraph-like node names.
 * @returns Numbering sequence command.
 */
export function createWordNumberingSequenceCommand(
  mode: "restart" | "continue",
  paragraphTypes: readonly string[]
): CommandSpec {
  return (value) => (context) => {
    const start = mode === "restart" ? readStart(value) : null;
    if (start === undefined) return false;
    const positions = collectWordNumberingCommandTargets(context, paragraphTypes)
      .filter(({ node }) => resolveWordParagraphNumbering(node.attrs.wordNumbering) !== null)
      .map(({ position }) => position);
    let changed = false;
    if (start !== null && positions.length > 0) {
      changed = startWordNumbers(context, positions[0]!, start, paragraphTypes, positions.at(-1));
    } else {
      // Each paragraph is read as the ones before it left the document.
      for (const position of positions) {
        const actions = readWordNumberingSequenceActionState({ doc: context.tr.doc }, position, paragraphTypes);
        if (!actions?.canContinue) continue;
        continueWordNumbers(context, position, actions, paragraphTypes);
        changed = true;
      }
    }
    if (!changed) return false;
    context.dispatch?.(context.tr);
    return true;
  };
}

/**
 * Creates an exact marker-owned restart or continue command.
 *
 * @param mode - Start the numbers again or count on.
 * @param paragraphTypes - Registered paragraph-like node names.
 * @returns Command that numbers from one paragraph on without moving selection.
 */
export function createWordNumberingSequenceAtPositionCommand(
  mode: "restart" | "continue",
  paragraphTypes: readonly string[]
): CommandSpec {
  const allowedTypes = new Set(paragraphTypes);
  return (value) => (context) => {
    const position = readPosition(value);
    const start = mode === "restart" ? readStart(value) : null;
    if (position === undefined || start === undefined) return false;
    const node = context.tr.doc.nodeAt(position);
    if (node === null || !node.isTextblock || !allowedTypes.has(node.type.name)) return false;
    const actions = readWordNumberingSequenceActionState({ doc: context.tr.doc }, position, paragraphTypes);
    if (actions === undefined || !(start === null ? actions.canContinue : actions.canRestart)) return false;
    if (start === null) continueWordNumbers(context, position, actions, paragraphTypes);
    else if (!startWordNumbers(context, position, start, paragraphTypes)) return false;
    context.dispatch?.(context.tr);
    return true;
  };
}

/**
 * @param context - Active command context.
 * @param position - Position before the first paragraph.
 * @param start - Number it starts at.
 * @param paragraphTypes - Registered paragraph-like node names.
 * @param until - Position before the last selected paragraph.
 * @returns Whether anything changed: a single paragraph that already starts at the number is left as it is.
 */
function startWordNumbers(
  context: CommandProps, position: number, start: number, paragraphTypes: readonly string[], until = position
): boolean {
  const current = resolveWordParagraphNumbering(context.tr.doc.nodeAt(position)?.attrs.wordNumbering);
  if (current === null || (until === position && current.startOverride === start)) return false;
  startWordNumberingSequence(context.tr, { position, start, paragraphTypes, until });
  return true;
}

/**
 * Counts on from the list before, or from the part of the same list before.
 *
 * @param context - Active command context.
 * @param position - Position before the first paragraph.
 * @param actions - What the paragraph can continue.
 * @param paragraphTypes - Registered paragraph-like node names.
 */
function continueWordNumbers(
  context: CommandProps, position: number, actions: WordNumberingSequenceActionState, paragraphTypes: readonly string[]
): void {
  const { tr } = context;
  const registry = resolveWordNumberingRegistry(tr.doc.attrs.wordNumberingRegistry);
  const numbering = resolveWordParagraphNumbering(tr.doc.nodeAt(position)!.attrs.wordNumbering)!;
  const continued = actions.continuationNumId;
  if (continued === null || continued === numbering.numId) {
    startWordNumberingSequence(tr, { position, start: null, paragraphTypes });
  } else if (resolveWordNumberingListId(registry, continued) === resolveWordNumberingListId(registry, numbering.numId)) {
    moveWordNumberingSequence(tr, { position, start: null, paragraphTypes, numId: continued });
  } else {
    relinkWordNumberingSequenceTail({
      context, position, sourceNumId: numbering.numId, continuationNumId: continued, level: numbering.level, paragraphTypes
    });
  }
}

/**
 * Validates one non-negative restart value.
 *
 * @param value - Candidate restart payload.
 * @returns Non-negative integer or undefined.
 */
function readStart(value: unknown): number | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const start = (value as RestartWordNumberingOptions).start;
  return Number.isInteger(start) && start >= 0 ? start : undefined;
}

/**
 * Reads one exact paragraph position from a marker command payload.
 *
 * @param value - Candidate marker payload.
 * @returns Non-negative document position, or undefined when invalid.
 */
function readPosition(value: unknown): number | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const position = (
    value as WordNumberingAtPositionOptions | RestartWordNumberingAtPositionOptions
  ).position;
  return Number.isInteger(position) && position >= 0 ? position : undefined;
}
