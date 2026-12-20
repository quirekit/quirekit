import type { QuireAiSlidesShapeKind } from "@quirekit/ai-contract";
import type { QuireAiSlidesShape } from "../types";

const kindLabels: Readonly<Record<QuireAiSlidesShapeKind, string>> = {
  text: "text", picture: "picture", table: "table", chart: "chart", group: "group", connector: "line", media: "media", other: "object"
};

/** @param shape - Native slide object. @returns Content without drawing metadata or edit targets. */
export function slideShapeText(shape: QuireAiSlidesShape): string[] {
  if (shape.table) return shape.table.map(row => row.map(cell => cell.replaceAll("\n", "<br/>")).join(" | "));
  if (shape.chart) {
    const { categories, series } = shape.chart;
    return [categories.join(" | "), ...series.map(item => `${item.name}: ${item.values.map(value => value ?? "-").join(" | ")}`)];
  }
  return shape.text.trim() ? [shape.text] : [];
}

/** @param emu - Length in EMU. @returns Centimetres with one decimal. */
export const cm = (emu: number) => Math.round(emu / 36000) / 10;

/** @param bounds - Frame in EMU, or null. @returns ` @x,y w×hcm`, or nothing for a shape without a frame. */
export function frameLabel(bounds: QuireAiSlidesShape["bounds"]): string {
  return bounds === null ? "" : ` @${cm(bounds.x)},${cm(bounds.y)} ${cm(bounds.width)}×${cm(bounds.height)}cm`;
}

/**
 * @param shape - Shape.
 * @returns What it is: its placeholder role, its drawn form for a shape without text, such as `ellipse`, or its kind.
 */
export function shapeKindLabel(shape: QuireAiSlidesShape): string {
  if (shape.placeholder === "title" || shape.placeholder === "ctrTitle") return "title";
  if (shape.placeholder === "subTitle") return "subtitle";
  if (shape.placeholder !== null) return "body";
  if (shape.form !== undefined && shape.text === "" && (shape.kind === "text" || shape.kind === "other")) return shape.form;
  return kindLabels[shape.kind];
}

/**
 * Renders one shape: its label, then its content. Text continues on indented lines; a table lists
 * its rows; a chart lists categories and series values.
 * @param id - Block id.
 * @param shape - Shape.
 * @param options - `role` replaces the label, such as `header`; `indent` is the line's leading space.
 * @returns View lines.
 */
export function renderShape(id: string, shape: QuireAiSlidesShape, options: { readonly role?: string; readonly indent?: string } = {}): string[] {
  const indent = options.indent ?? "  ";
  const label = options.role ?? shapeKindLabel(shape);
  const head = `${indent}[${id}] ${label}${frameLabel(shape.bounds)}`;
  const more = `${indent}    `;
  if (shape.table !== undefined) {
    const columns = shape.table[0]?.length ?? 0;
    return [`${head} table ${shape.table.length}×${columns}`, ...shape.table.map((row, index) => `${more}row ${index + 1}: ${row.map(cell => cell.replaceAll("\n", "<br/>")).join(" | ")}`)];
  }
  if (shape.chart !== undefined) {
    const { kind, categories, series } = shape.chart;
    return [`${head} ${kind} chart; categories: ${categories.join(" | ")}`, ...series.map(item => `${more}series ${JSON.stringify(item.name)}: ${item.values.map(value => value ?? "-").join(" | ")}`)];
  }
  // A picture still to be generated looks empty in slide pictures until the request ends; the view says so, so it is kept.
  if (shape.pending !== undefined) return [`${head} picture placeholder, being filled with a generated picture (keep it; slide_look waits for it): ${shape.pending}`];
  // Generation gives up after a few tries; the same description is refused again, so the view asks for another.
  if (shape.failed !== undefined) return [`${head} picture placeholder whose picture could not be generated, possibly refused by the picture service: ${shape.failed}. Replace its text with a different description of a picture that fits the slide to generate a new one; delete it only when the slide reads well without a picture`];
  // A drawn shape without text has nothing after its frame; an empty placeholder or text box keeps its colon, ready for text.
  if (shape.text === "" && shape.placeholder === null && (shape.kind !== "text" || shape.form !== undefined)) return [head];
  const [first = "", ...rest] = shape.text.split("\n");
  return [`${head}: ${first}`, ...rest.map(line => `${more}${line}`)];
}
