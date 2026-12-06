import { frameLabel, renderShape, shapeKindLabel } from "./shape";
import type { QuireAiSlidesElement, QuireAiSlidesShape, QuireAiSlidesSlide, QuireAiSlidesStructure } from "../types";
import type { QuireAiSlidesIdentity } from "./view";

/** Repeated items of a slide's structure. */
export type QuireAiSlidesItems = Extract<QuireAiSlidesElement, { kind: "items" }>;

/** How each arrangement of items reads in the view. */
const arrangements = { row: "side by side", column: "one under another", grid: "in a grid" } as const;

/**
 * @param items - Repeated items.
 * @returns The shape their unit id is kept by: their first link, or else their lowest shape id.
 */
export function itemsAnchor(items: QuireAiSlidesItems): number {
  return items.links[0] ?? Math.min(...items.items.flat());
}

/** @param elements - Elements. @returns The repeated item groups among them and inside their boxes. */
function itemsIn(elements: readonly QuireAiSlidesElement[]): QuireAiSlidesItems[] {
  return elements.flatMap(element => element.kind === "items" ? [element] : element.kind === "box" ? itemsIn(element.holds) : []);
}

/** @param structure - Structure. @returns Its repeated item groups, those inside boxes included. */
export function itemGroups(structure: QuireAiSlidesStructure | undefined): QuireAiSlidesItems[] {
  return itemsIn(structure?.content ?? []);
}

/**
 * @param shapes - Shapes of the slide by id.
 * @param ids - Shape ids.
 * @returns The bounding frame of those shapes that have one.
 */
function boundsOf(shapes: ReadonlyMap<number, QuireAiSlidesShape>, ids: readonly number[]): QuireAiSlidesShape["bounds"] {
  const frames = ids.map(id => shapes.get(id)?.bounds).filter(frame => frame != null);
  if (frames.length === 0) return null;
  const x = Math.min(...frames.map(f => f.x)), y = Math.min(...frames.map(f => f.y));
  return { x, y, width: Math.max(...frames.map(f => f.x + f.width)) - x, height: Math.max(...frames.map(f => f.y + f.height)) - y };
}

/** Parts from which a group without text reads as one drawing. */
const drawingParts = 4;

/** @param slide - Slide. @param group - Group shape. @returns What it holds, nested groups included. */
function partsOf(slide: QuireAiSlidesSlide, group: number): QuireAiSlidesShape[] {
  return slide.shapes.flatMap(shape => shape.parent === group ? [shape, ...partsOf(slide, shape.id)] : []);
}

/**
 * Lists shapes on one line: texts with their text, then drawn shapes by form, runs of consecutive ids with the same
 * form collapsed, such as `[b7]–[b24] ellipse ×18`.
 * @param ids - Shape ids.
 * @param shapes - Shapes of the slide by id.
 * @param block - Block id of a shape.
 * @returns The line, without leading space.
 */
function compactLine(ids: readonly number[], shapes: ReadonlyMap<number, QuireAiSlidesShape>, block: (shape: number) => string): string {
  const texts: string[] = [];
  const drawn: { id: string; label: string }[] = [];
  for (const id of ids) {
    const shape = shapes.get(id);
    if (shape === undefined) continue;
    if (shape.text !== "") texts.push(`[${block(id)}] ${shape.text.replaceAll("\n", " / ")}`);
    else drawn.push({ id: block(id), label: shape.table !== undefined ? `table ${shape.table.length}×${shape.table[0]?.length ?? 0}` : shapeKindLabel(shape) });
  }
  const runs: string[] = [];
  for (let start = 0; start < drawn.length;) {
    let end = start;
    while (end + 1 < drawn.length && drawn[end + 1]!.label === drawn[start]!.label && Number(drawn[end + 1]!.id.slice(1)) === Number(drawn[end]!.id.slice(1)) + 1) end += 1;
    runs.push(end === start ? `[${drawn[start]!.id}] ${drawn[start]!.label}` : `[${drawn[start]!.id}]–[${drawn[end]!.id}] ${drawn[start]!.label} ×${end - start + 1}`);
    start = end + 1;
  }
  return [texts.join(" · "), runs.length === 0 ? "" : `drawn: ${runs.join(", ")}`].filter(Boolean).join("; ");
}

/**
 * Renders a slide's shapes as the editor read its structure: the header, the content in reading order (repeated items
 * as one unit with one line per item, boxes with what they hold), any shape the structure does not name, and the
 * furniture on one line. Members of a group shape follow it, indented.
 * @param slide - Slide with its structure.
 * @param structure - What the slide shows.
 * @param identity - Id table.
 * @param details - Whether to list every part of a drawing with its frame, rather than its parts on one line.
 * @returns View lines.
 */
export function renderStructure(slide: QuireAiSlidesSlide, structure: QuireAiSlidesStructure, identity: QuireAiSlidesIdentity, details = false): string[] {
  const shapes = new Map(slide.shapes.map(shape => [shape.id, shape]));
  const block = (id: number) => identity.shape(slide.key, id);
  const named = new Set<number>();
  const lines: string[] = [];
  const shape = (id: number, options: { role?: string; indent?: string } = {}) => {
    const found = shapes.get(id);
    if (found === undefined) return;
    named.add(id);
    lines.push(...renderShape(block(id), found, options));
    // A group brings its members, indented under it; a drawing made of many parts, such as a mascot, reads as one thing.
    const parts = details ? [] : partsOf(slide, id);
    if (parts.length >= drawingParts && parts.every(part => part.text === "" && part.table === undefined && part.chart === undefined && part.pending === undefined && part.failed === undefined)) {
      for (const part of parts) named.add(part.id);
      lines.push(`${options.indent ?? "  "}    ${compactLine(parts.map(part => part.id), shapes, block)}`);
    } else for (const member of slide.shapes) if (member.parent === id) shape(member.id, { indent: `${options.indent ?? "  "}    ` });
  };
  // Each level of boxes indents what it holds by four more spaces.
  const element = (item: QuireAiSlidesElement, indent: string) => {
    if (item.kind === "shape") shape(item.shape, { indent });
    else if (item.kind === "box") {
      shape(item.shape, { role: "box", indent });
      for (const held of item.holds) element(held, `${indent}    `);
    } else {
      const unit = identity.unit(slide.key, itemsAnchor(item));
      const links = item.links.filter(id => shapes.has(id));
      for (const id of [...item.items.flat(), ...links]) named.add(id);
      lines.push(`${indent}[${unit}] ${item.items.length} items ${arrangements[item.layout]}${links.length === 0 ? "" : `, joined by ${links.map(id => `[${block(id)}] ${shapeKindLabel(shapes.get(id)!)}`).join(", ")}`}:`);
      item.items.forEach((members, index) => lines.push(`${indent}  [${unit}.${index + 1}]${frameLabel(boundsOf(shapes, members))}: ${compactLine(members, shapes, block)}`));
    }
  };
  // A placeholder keeps its own label (title, subtitle); other header text is named as the header.
  for (const id of structure.header) shape(id, shapes.get(id)?.placeholder == null ? { role: "header" } : {});
  for (const item of structure.content) element(item, "  ");
  for (const found of slide.shapes) if (found.parent === undefined && !named.has(found.id) && !structure.furniture.includes(found.id)) shape(found.id);
  const furniture = structure.furniture.filter(id => shapes.has(id));
  if (furniture.length > 0) lines.push(`  furniture, as on other slides: ${compactLine(furniture, shapes, block)}`);
  return lines;
}
