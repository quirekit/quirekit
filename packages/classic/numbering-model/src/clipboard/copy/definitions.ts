import type { WordParagraphMeasurement } from "@quirekit/classic-paragraph-model";
import type { WordNumberingLevel } from "../../types";
import { readWordHtmlNumberFormat } from "./formats";
import type { WordHtmlCopiedList } from "../types";

/**
 * Writes Word's `@list` style rules for the copied lists, the definitions Word reads back on paste: format, marker
 * text, start value, suffix and the level's own indentation.
 *
 * @param lists - Copied lists in their HTML naming order.
 * @returns CSS text for one `<style>` element.
 */
export function writeWordHtmlListDefinitions(lists: readonly WordHtmlCopiedList[]): string {
  return lists.map(list => Object.values(list.levels)
    .sort((left, right) => left.level - right.level)
    .map(level => `@list ${list.name}:level${level.level + 1} {${writeLevel(level, list.starts.get(level.level))}}`)
    .join("\n")).join("\n");
}

/**
 * @param level - Effective level definition.
 * @param start - Restart value carried by the first copied paragraph of the level, if any.
 * @returns Declarations of one level rule.
 */
function writeLevel(level: WordNumberingLevel, start: number | undefined): string {
  const declarations: string[] = [];
  const format = readWordHtmlNumberFormat(level.format);
  if (format !== undefined) declarations.push(`mso-level-number-format:${format}`);
  declarations.push(`mso-level-text:${quote(level.text)}`);
  const first = start ?? level.start;
  if (level.format !== "bullet" && first !== 1) declarations.push(`mso-level-start-at:${first}`);
  if (level.suffix !== "tab") declarations.push(`mso-level-suffix:${level.suffix === "space" ? "space" : "none"}`);
  const left = points(level.paragraphIndentation.start), indent = points(level.paragraphIndentation.firstLine);
  if (left !== undefined) declarations.push(`margin-left:${left}pt`);
  if (indent !== undefined) declarations.push(`text-indent:${indent}pt`);
  return `${declarations.join(";")};`;
}

/** @param text - Marker template. @returns CSS string literal. */
function quote(text: string): string {
  return `"${text.replace(/[\\"]/gu, character => `\\${character}`)}"`;
}

/** @param measurement - Level indentation. @returns Points, or undefined for character units or no value. */
function points(measurement: WordParagraphMeasurement | null): number | undefined {
  return measurement?.unit === "dxa" ? measurement.value / 20 : undefined;
}
