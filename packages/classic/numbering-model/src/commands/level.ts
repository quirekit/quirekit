import type { CommandProps, CommandSpec } from "@quirekit/core";
import { normalizeWordParagraphFormatting, resolveWordParagraphFormatting } from "@quirekit/classic-paragraph-model";
import { createDefaultWordNumberingRegistry, getDefaultWordAbstractNumId, resolveWordNumberingRegistry, resolveWordNumberingSharedDefinitionId, resolveWordParagraphNumbering } from "../model";
import { allocateWordNumberingPresetAbstractId } from "../presets/materialize";
import type { WordAbstractNumbering } from "../types";
import { installWordNumberingDefinition } from "./preset/install";
import { collectWordNumberingCommandTargets } from "./targets";

/**
 * Creates a command that changes selected list levels by one.
 *
 * @param delta - Positive one for deeper, negative one for shallower.
 * @param paragraphTypes - Registered paragraph-like node names.
 * @returns Level-adjustment command clamped to Word's nine levels.
 */
export function createAdjustWordListLevelCommand(
  delta: -1 | 1,
  paragraphTypes: readonly string[]
): CommandSpec {
  return () => (context) => {
    let changed = false;
    for (const { position } of collectWordNumberingCommandTargets(context, paragraphTypes)) {
      // An earlier target can have moved the whole list to a new instance.
      let node = context.tr.doc.nodeAt(position)!;
      let numbering = resolveWordParagraphNumbering(node.attrs.wordNumbering);
      if (numbering === null) continue;
      const level = Math.min(8, Math.max(0, numbering.level + delta));
      if (level === numbering.level) continue;
      let definition = readDefinition(context, numbering.numId);
      if (definition === undefined) continue;
      if (definition.levels[String(level)] === undefined) {
        installLevel(context, definition, numbering.numId, level);
        node = context.tr.doc.nodeAt(position)!;
        numbering = resolveWordParagraphNumbering(node.attrs.wordNumbering)!;
        definition = readDefinition(context, numbering.numId)!;
      }
      const paragraph = resolveWordParagraphFormatting(node.attrs.wordParagraph);
      const nextLevel = definition.levels[String(level)]!;
      context.tr.setNodeMarkup(position, undefined, {
        ...node.attrs,
        wordNumbering: { ...numbering, level, startOverride: null },
        wordParagraph: paragraph.indentation.start === null && paragraph.indentation.firstLine === null
          && !nextLevel.paragraphStyleId ? node.attrs.wordParagraph : normalizeWordParagraphFormatting({
          ...paragraph,
          ...(nextLevel.paragraphStyleId ? { styleId: nextLevel.paragraphStyleId } : {}),
          indentation: { ...paragraph.indentation, start: null, firstLine: null }
        })
      });
      changed = true;
    }
    if (!changed) return false;
    context.dispatch?.(context.tr);
    return true;
  };
}

/**
 * @param context - Active command context.
 * @param numId - Concrete numbering instance id.
 * @returns Definition of the instance, or undefined for a dangling reference.
 */
function readDefinition(context: CommandProps, numId: string): WordAbstractNumbering | undefined {
  const registry = resolveWordNumberingRegistry(context.tr.doc.attrs.wordNumberingRegistry);
  return registry.abstractNums[registry.nums[numId]?.abstractNumId ?? ""];
}

/**
 * Gives a list a level its definition lacks, taken from the default list of its kind.
 *
 * @param context - Active command context.
 * @param definition - Definition without the level.
 * @param numId - An instance of the list.
 * @param level - Zero-based level to add.
 */
function installLevel(context: CommandProps, definition: WordAbstractNumbering, numId: string, level: number): void {
  const registry = resolveWordNumberingRegistry(context.tr.doc.attrs.wordNumberingRegistry);
  const fallback = createDefaultWordNumberingRegistry().abstractNums[getDefaultWordAbstractNumId(definition.kind)]!;
  installWordNumberingDefinition(context, {
    ...definition,
    id: allocateWordNumberingPresetAbstractId(registry),
    levels: { ...definition.levels, [String(level)]: fallback.levels[String(level)]! }
  }, numId, resolveWordNumberingSharedDefinitionId(registry, numId));
}
