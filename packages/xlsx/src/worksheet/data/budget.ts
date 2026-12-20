import { readWorkbookRaster, type WorkbookCell } from "@quirekit/workbook";

// Estimate the working set for retained inputs, the grid and calculation projections.
// The 400k-input / 100k-formula desktop benchmark needs about 700 MiB including the archive and its parts.
const openingBudget = 768 * 1024 * 1024;
const inputBytes = 1024;
// Dense numbers share the immutable native baseline, use typed canonical rows and
// stream changes against native offsets. Include both grid and calculation projections.
const numericBytes = 336;
const formulaOverhead = 3 * 1024;
// The row evaluator retains scalar inputs and results, with one native calculation window at a time.
const windowBytes = 96 * 1024 * 1024;
const rowInput = 512;
const rowFormula = 896;
const shortestFormulaCell = "<c><f/></c>".length;

/** @param count - Explicit style references on one numeric row.
 * @returns Allowance for row ownership, transfer and grid display, even for repeated styles. */
export function numericStyleBytes(count: number): number { return count ? 128 + 96 * count : 0; }

/** @param remaining - Bytes left after accounting for the known or projected workload. */
function assertAllowance(remaining: number): void {
  if (remaining < 0) throw new Error("工作簿中的单元格和公式预计占用内存过多，请拆分工作簿或减少公式。");
}

/** @param archive - Source bytes. @param expanded - Declared expanded bytes of every member.
 * @param cells - Observed inputs. @param formulas - Observed formulas.
 * @param numeric - Potentially compact numeric inputs. Actual row ownership is checked during import.
 * @returns Whether these known costs alone already exceed the normal opening budget. */
export function exceedsXlsxEditBudget(archive: number, expanded: number, cells: number, formulas: number, numeric = 0): boolean {
  return 2 * archive + expanded + (cells - numeric) * inputBytes + numeric * numericBytes + formulas * formulaOverhead > openingBudget;
}

/** @param archive - Source archive bytes. @param expanded - Advertised expansion of all parts.
 * @param cells - Observed positions. @param formulas - Observed formulas.
 * @returns Whether a row-bounded editor can attempt a full eligibility check. */
export function fitsRowCalculation(archive: number, expanded: number, cells: number, formulas: number): boolean {
  return windowBytes + 2 * archive + expanded + cells * rowInput + formulas * rowFormula <= openingBudget;
}

/** Estimated working set shared by all worksheets in a single import, including hidden sheets. */
export class XlsxReadBudget {
  private remaining = openingBudget;
  private preflightAllowance = openingBudget;

  /** @param archiveBytes - Compressed input retained alongside the caller's bytes.
   * @param parts - Expanded parts, one record per native path regardless of how many cells use it.
   * @param rowCalculation - Dedicated evaluator with verified row-local dependencies and bounded solves. */
  constructor(archiveBytes: number, parts: Readonly<Record<string, Uint8Array>>, readonly rowCalculation = false) {
    if (rowCalculation) this.remaining = this.preflightAllowance = openingBudget - windowBytes;
    this.chargePackage(archiveBytes, parts);
  }

  /** @param archiveBytes - Bytes retained by the caller and the reader.
   * @param parts - Final parts, known only after the writer has refreshed cached results. */
  chargePackage(archiveBytes: number, parts: Readonly<Record<string, Uint8Array>>): void {
    let bytes = 2 * archiveBytes;
    for (const part of Object.values(parts)) {
      bytes += part.byteLength;
      // Reserve the encoded image's UTF-16 storage using its actual header, independent of its extension.
      if (readWorkbookRaster(part)) bytes += 8 * Math.ceil(part.byteLength / 3);
    }
    // The writer learns the package cost last. It must fit both transient row scans and retained inputs.
    assertAllowance(Math.min(this.remaining, this.preflightAllowance) - bytes);
    this.remaining -= bytes;
    this.preflightAllowance -= bytes;
  }

  /** @param characters - Size of the next worksheet XML.
   * @returns Whether even a compact sheet could exceed the remaining allowance and needs counting before parsing. */
  needsPreflight(characters: number): boolean {
    return Math.floor(characters / shortestFormulaCell) * (inputBytes + formulaOverhead) > this.remaining;
  }

  /** Checks a potential worksheet before building its DOM. Only actual inputs consume the budget.
   * @param cells - Populated positions, including formulas.
   * @param formulas - Native formula positions, including shared group members.
   * @param numeric - Subset stored in packed numeric rows, never formulas.
   * @param styleBytes - Additional charge for explicit numeric cell styles. */
  check(cells: number, formulas: number, numeric = 0, styleBytes = 0): void {
    const available = this.remaining - styleBytes - (cells - numeric) * (this.rowCalculation ? rowInput : inputBytes)
      - numeric * numericBytes - formulas * (this.rowCalculation ? rowFormula : formulaOverhead);
    assertAllowance(available);
    this.preflightAllowance = Math.min(this.preflightAllowance, available);
  }

  /** @param count - Verified inputs of complete, tightly packed numeric rows.
   * @param styleBytes - Numeric style references reserved for these rows. */
  consumeNumeric(count: number, styleBytes = 0): void {
    this.remaining -= numericBytes * count + styleBytes;
    assertAllowance(this.remaining);
  }

  /** @param input - Projected input, after native shared formulas have been expanded. */
  consume(input: WorkbookCell): void {
    this.remaining -= this.rowCalculation ? rowInput : inputBytes;
    if (this.rowCalculation && input.kind === "value" && typeof input.value === "string") this.remaining -= 2 * input.value.length;
    if (input.kind === "formula") this.remaining -= (this.rowCalculation ? rowFormula : formulaOverhead) + 2 * input.formula.length;
    assertAllowance(this.remaining);
  }
}
