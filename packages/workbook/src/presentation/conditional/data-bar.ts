import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import type { WorkbookAddress, WorkbookCellResult, WorkbookRange } from "../../model/types";
import { compileWorkbookConditionalMatcher } from "./match";
import { workbookConditionalDistribution, workbookConditionalProportion, workbookConditionalThreshold } from "./numeric";
import type { WorkbookConditionalBarBound, WorkbookConditionalBarDrawing, WorkbookConditionalDistribution, WorkbookConditionalFormat,
  WorkbookConditionalPreviewMatches, WorkbookConditionalPreviewRule, WorkbookConditionalThresholdReader } from "./types";

/** @param rules - Editable rules in published order. @param previews - Ordered conditional rules from a retained source.
 * @returns Supported bars and preceding highlighters in the same order on screen and in file output. */
export function workbookConditionalBarRules(rules: readonly WorkbookConditionalFormat[], previews?: readonly WorkbookConditionalPreviewRule[]): readonly WorkbookConditionalFormat[] {
  return previews ? previews.flatMap((rule): WorkbookConditionalFormat[] => rule.kind === "format" ? [rule.format]
    : rule.kind === "formula" ? [{ ...rule, predicate: { kind: "formula", formula: rule.formula } }] : []) : rules;
}

/** @param cell - A committed cell result. @returns A finite numeric value if it participates in a bar. */
function number(cell: WorkbookCellResult): number | undefined {
  if (cell.status === "value" && typeof cell.value === "number" && Number.isFinite(cell.value)) return cell.value;
}

/** @param source - Endpoint definition. @param end - Which end of the range it controls.
 * @param range - Observed distribution when required. @param formula - Value of a scalar endpoint expression.
 * @returns The endpoint in worksheet number units. */
function threshold(source: WorkbookConditionalBarBound, end: "minimum" | "maximum", range: WorkbookConditionalDistribution | undefined,
  formula: (expression: string) => number | null | undefined): number {
  if (source.type === "formula") return formula(source.formula) ?? NaN;
  if ("value" in source) return workbookConditionalThreshold(source, range);
  if (!range) return NaN;
  if (source.type === "extreme") return range[end];
  return end === "minimum" ? Math.min(0, range.minimum) : Math.max(0, range.maximum);
}

/** @param rule - Bar rule in its published order. @param read - Typed results at one revision.
 * @param readThreshold - Numeric formulas calculated at the same revision.
 * @returns Cell-relative geometry using the rule's shared numeric scale. */
function compileBar(rule: WorkbookConditionalFormat, read: (address: WorkbookAddress) => WorkbookCellResult, readThreshold?: WorkbookConditionalThresholdReader):
  ((value: number) => WorkbookConditionalBarDrawing) | undefined {
  const bar = rule.predicate;
  if (bar.kind !== "dataBar") return;
  const { minimum, maximum } = bar;
  let range: WorkbookConditionalDistribution | undefined;
  if ([minimum, maximum].some(bound => bound.type !== "number" && bound.type !== "formula")) {
    try {
      range = workbookConditionalDistribution(rule, read, minimum.type === "percentile" || maximum.type === "percentile");
    } catch (cause) {
      if (cause instanceof WorkbookError && cause.code === "calculation-unavailable") return;
      throw cause;
    }
  }
  /** @param expression - Rule's authored threshold. @returns Its scalar at this revision. */
  const formula = (expression: string) => readThreshold?.(rule.id, expression);
  const low = threshold(minimum, "minimum", range, formula);
  const high = threshold(maximum, "maximum", range, formula);
  if (!Number.isFinite(low) || !Number.isFinite(high) || !(low < high)) return;
  const shortest = (bar.minLength ?? 0) / 100, longest = (bar.maxLength ?? 100) / 100;
  const signed = bar.axis !== "none" && low < 0;
  const midpoint = signed && bar.axis === "middle";
  const origin = !signed ? 0 : midpoint ? 0.5 : high <= 0 ? 1 : workbookConditionalProportion(0, low, high);
  const axis = origin > 0 && origin < 1 ? origin : undefined;
  const magnitude = Math.max(-low, high);

  // Centered bars compare absolute magnitudes on a shared scale. Automatic axes allocate width by endpoint.
  return value => {
    const reversed = signed && value < 0;
    const noPositiveSide = signed && high <= 0 && !reversed;
    const fraction = noPositiveSide ? 0
      : midpoint ? Math.min(Math.abs(value), reversed ? -low : high) / magnitude
      : reversed ? 1 - workbookConditionalProportion(value, low, Math.min(high, 0)) : workbookConditionalProportion(value, signed ? 0 : low, high);
    const length = noPositiveSide || (signed && value === 0) ? 0 : shortest + fraction * (longest - shortest);
    const extent = reversed ? origin * length : (1 - origin) * length;
    return { left: reversed ? origin - extent : origin, right: reversed ? origin : origin + extent,
      reversed, axis, axisColor: bar.axisColor ?? "#000000", color: value < 0 ? bar.negativeColor ?? bar.color : bar.color,
      gradient: bar.gradient, showValue: bar.showValue };
  };
}

/** @param rules - Published rules in their worksheet priority order. @param read - Results in the same revision.
 * @param formulaMatches - Calculated conditional expressions at that revision. @param readThreshold - Scalar threshold results.
 * @returns Sparse coverage and a shared calculation of all bars requested during one revision. */
export function createWorkbookConditionalBarReader(rules: readonly WorkbookConditionalFormat[],
  read: (address: WorkbookAddress) => WorkbookCellResult, formulaMatches: (id: string) => WorkbookConditionalPreviewMatches | undefined,
  readThreshold?: WorkbookConditionalThresholdReader) {
  const entries = rules.flatMap((rule, priority) => rule.stopIfTrue || rule.predicate.kind === "dataBar"
    ? rule.ranges.map(range => ({ rule, range, priority })) : []);
  entries.sort((left, right) => left.range.startRow - right.range.startRow || left.range.startColumn - right.range.startColumn);
  const scan = indexWorkbookRanges(entries, entry => entry.range);
  const scales = new Map<string, ReturnType<typeof compileBar>>();
  const blockers = new Map<string, ReturnType<typeof compileWorkbookConditionalMatcher>>();

  /** @param window - Physical worksheet region. @returns Bar coverage intersecting the region, without visiting its cells. */
  function ranges(window: WorkbookRange): readonly WorkbookRange[] {
    const found: WorkbookRange[] = [];
    scan(window, ({ rule, range }) => {
      if (rule.predicate.kind === "dataBar") found.push(range);
      return false;
    });
    return found;
  }

  /** @param address - Physical sheet position. @param result - Numeric projection when already available.
   * @returns Highest-priority visible bar and its label rule. */
  function at(address: WorkbookAddress, result?: WorkbookCellResult): WorkbookConditionalBarDrawing | undefined {
    const { sheetId, row, column } = address;
    const candidates: typeof entries = [];
    scan({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, entry => { candidates.push(entry); return false; });
    if (!candidates.some(({ rule }) => rule.predicate.kind === "dataBar")) return;
    const value = number(result ?? read(address));
    if (value === undefined) return;
    candidates.sort((left, right) => left.priority - right.priority);
    for (const { rule } of candidates) {
      if (rule.predicate.kind === "dataBar") {
        if (!scales.has(rule.id)) scales.set(rule.id, compileBar(rule, read, readThreshold));
        const scale = scales.get(rule.id);
        if (scale) return scale(value);
      } else {
        try {
          let matches = blockers.get(rule.id);
          if (!matches) {
            matches = compileWorkbookConditionalMatcher(rule, read, () => formulaMatches(rule.id));
            blockers.set(rule.id, matches);
          }
          if (matches(address)) return;
        } catch (error) {
          if (error instanceof WorkbookError && error.code === "calculation-unavailable") return;
          throw error;
        }
      }
    }
  }
  return { ranges, at };
}
