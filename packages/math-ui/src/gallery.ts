import { createMathMatrixTemplate, mathTemplates, type MathMatrixEnvironment } from '@quirekit/math';
import { formulaChoices, formulaCommands, matchesFormula } from './vue/palette/catalog';

/**
 * A category searches the whole catalog once a query is present. While setting
 * up a matrix there are no hidden grid choices for Enter to activate.
 * @param group - Initial family, omitted for inline command search.
 * @param query - Current input including possible whitespace.
 * @param matrix - Retained matrix setup while temporarily searching.
 * @param active - Current result index.
 * @returns Visible items, highlight and ownership of keyboard activation.
 */
export function formulaGallery(group: string | undefined, query: string, matrix: MathMatrixEnvironment | undefined, active: number) {
  const searching = !!query.trim();
  const configuring = !!matrix && !searching;
  const items = configuring ? [] : !group ? formulaCommands(query)
    : formulaChoices.filter(item => searching ? matchesFormula(item, query) : item.group === group);
  return { items, configuring, highlight: configuring || group && !searching ? -1 : active };
}

/**
 * @param value - Command identity selected in a toolbar gallery.
 * @returns A catalog-backed action. Unknown identities cannot insert a draft.
 */
export function formulaInsertion(value: string) {
  if (value.startsWith('symbol:')) {
    return formulaChoices.some(item => item.value === value) ? { kind: 'symbol', text: value.slice(7) } as const : undefined;
  }
  const template = mathTemplates.find(item => item.id === value);
  if (!template) return;
  if (value.startsWith('matrix-')) return { kind: 'matrix', environment: value.slice(7) as MathMatrixEnvironment } as const;
  return { kind: 'template', template } as const;
}

/**
 * @param environment - Selected matrix shape.
 * @param rows - Row count from the gallery.
 * @param columns - Column count retained while switching shapes.
 * @returns The single insertion previewed and committed by both hosts.
 */
export function formulaMatrix(environment: MathMatrixEnvironment, rows: string, columns: string) {
  return createMathMatrixTemplate(environment, Number(rows), environment === 'cases' ? 2 : Number(columns))!;
}
