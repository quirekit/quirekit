import { createQuireTableBreakLeadState, resolveQuireTableBreakReserve } from "@quirekit/layout/table";
import type { QuireLayoutBox } from "../../../types";
import { createQuireTableCellSourceTextReader } from "../../../table/sub-layout";
import {
  createQuireRepeatedTableHeaderPageLeadingBand,
  createQuireRepeatedTableHeaderState
} from "../../repeated-table-headers";
import {
  collectQuireTableCellRowLineSlices
} from "../../table-cell";
import { createQuireTableRowMeasuredLineSlicesFromCellLineSlices } from "../../table-row";
import { readQuireLayoutBoxChildren } from "../children";
import { createQuireTableCellLineSourceFragment } from "../provenance";
import type {
  QuireMeasuredSourceItemOptions,
  QuireMeasuredSourceItemSink
} from "../types";

/** Options for producing measured items from one table layout box. */
interface QuireTableRowMeasuredItemsOptions {
  /** Table layout box whose body rows should become measured items. */
  readonly box: QuireLayoutBox;
  /** Sink that appends measured items while preserving source-flow gaps. */
  readonly pushItem: QuireMeasuredSourceItemSink;
}

/**
 * Pushes measured pagination items for every row in a table layout box.
 *
 * @param options - Table box and measured-item sink.
 */
export function pushQuireTableRowMeasuredItems(
  options: QuireTableRowMeasuredItemsOptions
): void {
  const { box, pushItem } = options;
  const rows = box.table?.rows ?? [];
  const repeatedHeader = createQuireRepeatedTableHeaderState(box.table);
  const repeatedHeaderBand = repeatedHeader === undefined
    ? undefined
    : createQuireRepeatedTableHeaderPageLeadingBand(repeatedHeader);
  const repeatedHeaderRowIndexes = new Set(repeatedHeader?.rowIndexes ?? []);
  const children = readQuireLayoutBoxChildren(box);
  const cells = box.table?.cells ?? [];
  const readCellText = createQuireTableCellSourceTextReader(cells, children);

  const tableId = box.table?.tableId ?? box.id;
  for (const row of rows) {
    const repeatedHeader = repeatedHeaderBand !== undefined && !repeatedHeaderRowIndexes.has(row.rowIndex);
    const lastRow = row.rowIndex === rows.length - 1;
    // Word draws the outer border where the table breaks: below the part ending a page, above the part opening one.
    const itemOptions = (opensRow: boolean, closesTable: boolean): QuireMeasuredSourceItemOptions => {
      const { lead, trailing } = resolveQuireTableBreakReserve(box.table, row.rowIndex, { opensRow, closesTable, repeatedHeader });
      const band = lead > 0
        ? { id: `${box.id}:break-top`, height: lead, continuationState: createQuireTableBreakLeadState(tableId, lead) }
        : repeatedHeader ? repeatedHeaderBand : undefined;
      return { ...(band === undefined ? {} : { pageLeadingBand: band }), ...(trailing > 0 ? { pageBreakTrailing: trailing } : {}) };
    };

    if (row.cantSplit) {
      pushItem(`${box.id}:row:${row.rowIndex}`, row.range, row.rect.y, row.rect.y + row.rect.height, itemOptions(true, lastRow));
      continue;
    }

    const cellLineSlices = collectQuireTableCellRowLineSlices({
      row,
      cells,
      readCellText
    });
    const slices = createQuireTableRowMeasuredLineSlicesFromCellLineSlices(
      row,
      cellLineSlices
    );

    if (slices.length === 0) {
      pushItem(`${box.id}:row:${row.rowIndex}`, row.range, row.rect.y, row.rect.y + row.rect.height, itemOptions(true, lastRow));
      continue;
    }

    const group = `${box.id}:row:${row.rowIndex}`;
    slices.forEach((slice, sliceIndex) => {
      pushItem(
        `${group}:line:${sliceIndex}`,
        slice.range,
        slice.top,
        slice.bottom,
        {
          ...itemOptions(sliceIndex === 0, lastRow && sliceIndex === slices.length - 1),
          group,
          sourceFragments: slice.cellLineSlices.map(
            createQuireTableCellLineSourceFragment
          )
        }
      );
    });
  }
}
