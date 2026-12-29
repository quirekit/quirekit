import { colLetter } from '../embedded-xlsx.ts';
import type { Area, Position } from './types.ts';

/** @param point - One-based coordinates. @returns Coordinates within SpreadsheetML bounds. */
export function checked(point: Position) {
  if (point.row < 1 || point.row > 1048576 || point.col < 1 || point.col > 16384) {
    throw new Error('Chart range exceeds worksheet bounds');
  }
  return point;
}

/** @param ref - A local A1 address. @returns One-based coordinates. */
export function position(ref: string): Position {
  const match = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/i.exec(ref);
  if (!match) throw new Error('Unsupported chart cell address');
  const col = [...match[1]!.toUpperCase()].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0);
  return checked({row: Number(match[2]), col});
}

/** @param ref - A local worksheet range. @returns A non-reversed rectangle. */
export function area(ref: string): Area {
  const parts = ref.split(':');
  const first = position(parts[0]!);
  const last = parts.length === 1 ? first : position(parts[1]!);
  if (parts.length > 2 || last.row < first.row || last.col < first.col) throw new Error('Invalid chart range');
  return {first, last};
}

/** @param point - Position in a sheet. @param absolute - Add formula anchors. @returns A1 notation. */
export function address(point: Position, absolute = false) {
  const anchor = absolute ? '$' : '';
  return anchor + colLetter(point.col - 1) + anchor + point.row;
}

/** @param span - Single row or column. @returns Number of cells. */
export function length({first, last}: Area) {
  if (last.row !== first.row && last.col !== first.col) throw new Error('Two-dimensional chart source');
  return 1 + last.row - first.row + last.col - first.col;
}

/** @param span - Source geometry. @param index - Zero-based point. @returns Its cell, extending in the same direction. */
export function at({first, last}: Area, index: number) {
  return checked(last.col > first.col ? {...first, col:first.col + index} : {...first, row:first.row + index});
}
