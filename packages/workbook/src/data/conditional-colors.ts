import { WorkbookError } from "../model/error";
import { indexWorkbookRanges } from "../model/range-index";
import type { WorkbookAddress, WorkbookCellResult } from "../model/types";
import { compileWorkbookConditionalColorScale } from "../presentation/conditional/color-scale";
import { compileWorkbookConditionalIconSet } from "../presentation/conditional/icon-set";
import { compileWorkbookConditionalMatcher } from "../presentation/conditional/match";
import { workbookConditionalNumber } from "../presentation/conditional/numeric";
import type { WorkbookConditionalBarPreview, WorkbookConditionalFormat, WorkbookConditionalIcon } from "../presentation/conditional/types";
import { isWorkbookFilterColor, workbookDataPaint } from "./colors";
import type { WorkbookDataColorSource, WorkbookFilterColorSource } from "./types";

/** @param bar - Retained fixed-endpoint bar. @param cell - Result on the same worksheet.
 * @returns Whether this bar can stop a lower-priority rule at this cell. */
function matchesBar({ minimum, maximum }: WorkbookConditionalBarPreview, cell: WorkbookCellResult): boolean {
  if (cell.status === "pending" || cell.status === "unavailable") {
    throw new WorkbookError("calculation-unavailable", "Wait for calculation before using conditional colors.");
  }
  if (cell.status !== "value" || typeof cell.value !== "number" || cell.value < minimum || maximum <= minimum) return false;
  if (cell.value === 0 || minimum < 0 && maximum > 0) return true;
  return maximum <= 0 ? cell.value < maximum : cell.value > minimum;
}

/** @param source - Live or private worksheet at one stable checkpoint. @returns Indexed conditional paint and icon queries. */
export function createWorkbookDataColorReader(source: WorkbookDataColorSource) {
  const retained = source.appearance?.sheets.get(source.sheetId)?.conditionalPreviews;
  const rules: readonly (WorkbookConditionalFormat | WorkbookConditionalBarPreview)[] = retained
    ? retained.map(entry => entry.kind === "format" ? entry.format : entry.kind === "dataBar" ? entry : {
      id: entry.id, ranges: entry.ranges, predicate: { kind: "formula", formula: entry.formula },
      style: entry.style, stopIfTrue: entry.stopIfTrue
    }) : source.rules;
  const entries = rules.flatMap((rule, priority) => {
    const style = "style" in rule ? rule.style : undefined;
    const scale = "predicate" in rule && rule.predicate.kind === "colorScale" ? rule.predicate : undefined;
    const icons = "predicate" in rule && rule.predicate.kind === "iconSet" ? rule.predicate : undefined;
    if (!scale && !icons && !rule.stopIfTrue && style?.background === undefined && style?.color === undefined) return [];
    let match: ((address: WorkbookAddress) => boolean) | undefined;
    /** @param address - Cell within this rule. @returns Whether the rule contributes its format there. */
    function matches(address: WorkbookAddress): boolean {
      if ("kind" in rule) return matchesBar(rule, source.result(address));
      match ??= compileWorkbookConditionalMatcher(rule, source.result, () => source.formulaMatches(rule));
      return match(address);
    }
    let interpolate: ReturnType<typeof compileWorkbookConditionalColorScale> | undefined;
    /** @param address - Candidate with scale coverage. @returns The gradient fill, if the cell is numeric. */
    function scaleFill(address: WorkbookAddress): string | undefined {
      if (!scale || "kind" in rule) return;
      const value = workbookConditionalNumber(source.result(address));
      if (value === undefined) return;
      if (!interpolate) {
        try { interpolate = compileWorkbookConditionalColorScale(rule, scale, source.result, (_, formula) => source.formulaThreshold?.(rule, formula)); }
        catch (cause) {
          if (!(cause instanceof WorkbookError) || cause.code !== "calculation-unavailable") throw cause;
          // Retain a pending result at this revision instead of scanning again for every visible cell.
          interpolate = () => { throw cause; };
        }
      }
      return interpolate(value);
    }
    let classify: ReturnType<typeof compileWorkbookConditionalIconSet> | undefined;
    /** @param address - A cell covered by the icon rule. @returns Its icon if a numeric result can be classified. */
    function iconAt(address: WorkbookAddress): WorkbookConditionalIcon | undefined {
      if (!icons || "kind" in rule) return;
      const value = workbookConditionalNumber(source.result(address));
      if (value === undefined) return;
      if (!classify) {
        try { classify = compileWorkbookConditionalIconSet(rule, icons, source.result, (_, formula) => source.formulaThreshold?.(rule, formula)); }
        catch (cause) {
          if (!(cause instanceof WorkbookError) || cause.code !== "calculation-unavailable") throw cause;
          classify = () => { throw cause; };
        }
      }
      return classify(value);
    }
    return rule.ranges.map(range => ({ range, priority, style, scale: scale ? scaleFill : undefined,
      icon: icons ? iconAt : undefined, stop: rule.stopIfTrue, matches }));
  });
  entries.sort((left, right) => left.range.startRow - right.range.startRow || left.range.startColumn - right.range.startColumn);
  const visit = indexWorkbookRanges(entries, entry => entry.range);
  const hasIcons = entries.some(entry => entry.icon);

  /** @param address - Logical cell. @param channel - Color being queried.
   * @returns Color contributed by the winning conditional rule, if any. */
  function conditional(address: WorkbookAddress, channel: WorkbookFilterColorSource): string | undefined {
    if (!entries.length) return undefined;
    const { sheetId, row, column } = address;
    const key = channel === "fill" ? "background" : "color";
    const relevant: typeof entries = [];
    let lastColor = -1;
    visit({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, entry => {
      const paints = (channel === "fill" && entry.scale !== undefined) || isWorkbookFilterColor(entry.style?.[key]);
      if (paints) lastColor = Math.max(lastColor, entry.priority);
      if (entry.stop || paints) relevant.push(entry);
      return false;
    });
    if (lastColor < 0) return undefined;
    // A stopping rule matters only where it can block a color contributed at a lower priority.
    relevant.sort((left, right) => left.priority - right.priority);
    for (const entry of relevant) {
      if (entry.priority > lastColor) break;
      if (entry.scale) {
        const fill = entry.scale(address);
        if (fill !== undefined) return fill;
        continue;
      }
      if (!entry.matches(address)) continue;
      const color = entry.style?.[key];
      if (isWorkbookFilterColor(color)) return color.toUpperCase();
      if (entry.stop) break;
    }
    return undefined;
  }
  return {
    conditional,
    /** @param address - A cell in the owner worksheet. @returns The first visible icon at this revision. */
    icon(address: WorkbookAddress): WorkbookConditionalIcon | undefined {
      if (!hasIcons) return;
      const { sheetId, row, column } = address;
      const candidates: typeof entries = [];
      visit({ sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column }, entry => {
        if (entry.icon || entry.stop) candidates.push(entry);
        return false;
      });
      if (!candidates.some(entry => entry.icon)) return;
      candidates.sort((left, right) => left.priority - right.priority);
      for (const entry of candidates) {
        const icon = entry.icon?.(address);
        if (icon) return icon;
        if (entry.stop && entry.matches(address)) return;
      }
    },
    /** @param address - Cell in the owner worksheet. @param channel - Color being compared.
     * @returns Effective comparison color, including null for no fill. */
    paint(address: WorkbookAddress, channel: WorkbookFilterColorSource): string | null | undefined {
      return conditional(address, channel) ?? workbookDataPaint(source.appearance, address, source.format(address), channel);
    }
  };
}
