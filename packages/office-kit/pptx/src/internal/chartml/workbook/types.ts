import type { XmlElement } from '../../xml/index.ts';
import type { SheetCell } from '../embedded-xlsx.ts';

/** One-based worksheet coordinates. */
export interface Position {
  /** Excel row. */
  row: number;
  /** Excel column. */
  col: number;
}

/** Inclusive rectangle on one worksheet. */
export interface Area {
  /** Upper left corner. */
  first: Position;
  /** Lower right corner. */
  last: Position;
}

/** Native chart reference with its sparse cached values. */
export interface Source {
  /** Formula element in the detached document. */
  formula: XmlElement;
  /** Worksheet token including original quotes. */
  token: string;
  /** Unescaped worksheet name. */
  sheet: string;
  /** Original referenced area. */
  area: Area;
  /** Present values by zero-based offset. */
  points: Map<number, SheetCell>;
}

/** Planned update for one worksheet address. */
export interface Update extends Position {
  /** Final channel value. */
  value: SheetCell;
  /** True only when expanding beyond this channel's original range. */
  fresh: boolean;
  /** Whether the submitted chart value changed. */
  changed: boolean;
}
