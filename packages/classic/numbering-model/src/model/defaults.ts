import { numberingPresets } from "@quirekit/numbering";
import type {
  WordAbstractNumbering,
  WordListKind,
  WordNumberingRegistry
} from "../types";
import { createWordNumberingPresetLevels } from "./preset-levels";

/** Stable built-in abstract definition id for decimal lists. */
export const defaultWordOrderedAbstractNumId = "quirekit-decimal";

/** Stable built-in abstract definition id for bullets. */
export const defaultWordBulletAbstractNumId = "quirekit-bullet";

/** Stable built-in abstract definition id for task lists. */
export const defaultWordTaskAbstractNumId = "quirekit-task";

/**
 * Creates the default registry definitions without sharing mutable records.
 *
 * @returns Registry with built-in definitions and no concrete instances.
 */
export function createDefaultWordNumberingRegistry(): WordNumberingRegistry {
  return {
    abstractNums: {
      [defaultWordOrderedAbstractNumId]: createAbstractDefinition("ordered"),
      [defaultWordBulletAbstractNumId]: createAbstractDefinition("bullet"),
      [defaultWordTaskAbstractNumId]: createAbstractDefinition("task")
    },
    nums: {},
    nextInstanceId: 1
  };
}

/**
 * Resolves the built-in abstract definition id for one product list kind.
 *
 * @param kind - Ordered, bullet, or task list family.
 * @returns Stable built-in abstract numbering id.
 */
export function getDefaultWordAbstractNumId(kind: WordListKind): string {
  if (kind === "ordered") return defaultWordOrderedAbstractNumId;
  if (kind === "bullet") return defaultWordBulletAbstractNumId;
  return defaultWordTaskAbstractNumId;
}

/**
 * Creates one built-in definition from the default preset of its list family.
 *
 * @param kind - Ordered, bullet, or task family.
 * @returns Immutable-shape abstract definition.
 */
function createAbstractDefinition(kind: WordListKind): WordAbstractNumbering {
  const preset = numberingPresets.find(({ id }) => id === `word.${kind}.default`)!;
  return {
    id: getDefaultWordAbstractNumId(kind),
    kind,
    levels: createWordNumberingPresetLevels(preset)
  };
}
