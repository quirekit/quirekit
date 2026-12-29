import { getMathCommands, featuredMathCommandIds, mathCommandCategories, matchesMathCommand } from '@quirekit/math';
import type { FormulaCatalogItem } from './types';

/** The core owns discovery semantics; this adapter adds only gallery sizing hints. */
export const formulaChoices: readonly FormulaCatalogItem[] = getMathCommands().map(item => ({ ...item, wide: item.group === 'sequences' || item.group === 'common' }));
export { featuredMathCommandIds as featuredFormulaIds, mathCommandCategories as formulaGroups, matchesMathCommand as matchesFormula };

/** Admitted matrix sizes. */
export const formulaDimensions = Array.from({ length: 8 }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }));

/**
 * Presents a compact list at the cursor until the user searches the full catalog.
 * @param query - Local search input.
 * @returns Matching structures and symbols.
 */
export function formulaCommands(query: string): readonly FormulaCatalogItem[] {
  return formulaChoices.filter(item => query.trim() ? matchesMathCommand(item, query) : [...featuredMathCommandIds, 'integral', 'product', 'limit', 'log-base', 'matrix-bmatrix', 'parentheses', 'symbol:π', 'symbol:∞'].includes(item.value));
}

/**
 * Computes grid density from the visible mathematical structures.
 * @param items - Filtered commands.
 * @returns The shared gallery layout key.
 */
export function formulaDensity(items: readonly FormulaCatalogItem[]) {
  const groups = new Set(items.map(item => item.group));
  if ([...groups].every(group => group === 'greek' || group === 'symbols')) return 'symbols';
  if (groups.has('common')) return 'presets';
  if (groups.has('sequences')) return 'sequences';
  if (groups.has('matrix')) return 'matrix';
  if (groups.has('calculus') || groups.has('operators') || groups.has('functions')) return 'structured';
  return 'basic';
}
