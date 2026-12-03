import type { Element } from "@xmldom/xmldom";
import { indexWorkbookRanges, parseWorkbookRange, workbookRangeContains, type WorkbookRange } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../../opc/shape";
import { isTrue, readIndex, spreadNs } from "../../../opc/xml";
import { indexCells, indexRows } from "../../positions";
import { compileXlsxSharedReferences } from "./references";

/** A verified shared master and its formula in native worksheet coordinates. */
interface XlsxSharedMaster {
  /** Actual source cell used to measure member offsets. */
  readonly source: WorkbookRange;
  /** Inclusive bounds of the native shared group. */
  readonly range: WorkbookRange;
  /** Compiled relative references for expanding this group's inputs. */
  readonly translate: ReturnType<typeof compileXlsxSharedReferences>;
}

const sharedAttributes = ["t", "si", "ref", "ca", "bx"];

/** @param formula - A native shared formula element. @returns Its index when the formula metadata is supported. */
function sharedIndex(formula: Element): number | undefined {
  const index = readIndex(formula, "si");
  return formula.namespaceURI === spreadNs && index !== undefined && index <= 0xffffffff
    && !isTrue(formula.getAttribute("bx")) && hasKnownAttributes(formula, sharedAttributes)
    && hasKnownChildren(formula, []) ? index : undefined;
}

/** @param data - Native sheetData containing the formula elements.
 * @param supportsNames - Checks that the shared expression's names can keep their native meaning.
 * @returns A member resolver that indexes masters only on a worksheet containing shared formulas. */
export function createXlsxSharedFormulaReader(data: Element, supportsNames?: (formula: string, source: WorkbookRange) => boolean) {
  let masters: ReadonlyMap<number, XlsxSharedMaster | undefined> | undefined;

  /** @returns Masters indexed by their worksheet-local shared group ID. */
  function indexMasters(): ReadonlyMap<number, XlsxSharedMaster | undefined> {
    const groups = new Map<number, XlsxSharedMaster | undefined>();
    let rows: Map<Element, number> | undefined;
    for (const formula of Array.from(data.getElementsByTagNameNS(spreadNs, "f"))) {
      if (formula.getAttribute("t") !== "shared" || !formula.hasAttribute("ref")) continue;
      const id = readIndex(formula, "si");
      if (id === undefined) continue;
      const cell = formula.parentNode as Element | null;
      const row = cell?.parentNode as Element | null;
      if (cell?.localName !== "c" || row?.localName !== "row" || row.parentNode !== data) continue;
      groups.set(id, groups.has(id) ? undefined : readMaster(formula, cell, row));
    }
    const entries = [...groups.values()].filter((group): group is XlsxSharedMaster => group !== undefined);
    if (entries.length > 1) {
      entries.sort((left, right) => left.range.startRow - right.range.startRow || left.range.startColumn - right.range.startColumn);
      const intersecting = indexWorkbookRanges(entries, entry => entry.range);
      for (const [id, entry] of groups) {
        if (entry && intersecting(entry.range, other => other !== entry)) groups.set(id, undefined);
      }
    }
    return groups;

    /** @param formula - Candidate master. @param cell - Its source XML cell. @param row - Its containing native row.
     * @returns Shared expression and validated origin, when the source can be expanded. */
    function readMaster(formula: Element, cell: Element, row: Element): XlsxSharedMaster | undefined {
      const expression = formula.textContent;
      if (!expression?.trim() || expression.length >= 8192 || sharedIndex(formula) === undefined) return;
      let source: WorkbookRange;
      let range: WorkbookRange;
      try {
        range = parseWorkbookRange("", formula.getAttribute("ref") ?? "");
        const reference = cell.getAttribute("r");
        if (reference) source = parseWorkbookRange("", reference);
        else {
          rows ??= new Map([...indexRows(data)].map(([index, element]) => [element, index]));
          const index = rows.get(row);
          const column = [...indexCells(row)].find(([, element]) => element === cell)?.[0];
          if (index === undefined || column === undefined) return;
          source = { sheetId: "", startRow: index, endRow: index, startColumn: column, endColumn: column };
        }
      } catch { return; }
      if (source.startRow !== source.endRow || source.startColumn !== source.endColumn || !workbookRangeContains(range, source)
        || supportsNames && !supportsNames(expression, source)) return;
      return { source, range, translate: compileXlsxSharedReferences(expression) };
    }
  }

  /** @param formula - Member's native formula record. @param row - Zero-based worksheet row.
   * @param column - Zero-based worksheet column. @returns Exact member expression, if it is safe to expand. */
  return function readSharedFormula(formula: Element, row: number, column: number): string | undefined {
    const id = sharedIndex(formula);
    if (id === undefined) return;
    masters ??= indexMasters();
    const master = masters.get(id);
    if (!master || row < master.range.startRow || row > master.range.endRow
      || column < master.range.startColumn || column > master.range.endColumn) return;
    const expression = master.translate(row - master.source.startRow, column - master.source.startColumn);
    return expression.length < 8192 ? expression : undefined;
  };
}
