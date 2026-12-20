import type { JsonParseResult } from './types';

/**
 * Parses only bounded source so the tree never performs unbounded synchronous work.
 * @param source - Original JSON text.
 * @param maxCharacters - Maximum input length admitted to tree inspection.
 * @returns Parsed value or a reason to keep the source view.
 */
export function parseJsonForViewer(source: string, maxCharacters: number): JsonParseResult {
  if (source.length > maxCharacters) return { kind: 'large' };
  try {
    return { kind: 'tree', value: JSON.parse(source) as unknown };
  } catch {
    return { kind: 'invalid' };
  }
}
