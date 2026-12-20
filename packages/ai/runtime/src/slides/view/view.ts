import { nameShapes, renderBuilds } from "./builds";
import { overflowSize } from "./overflow";
import { briefLine, designLines, designNoteLine, directionLines, planLines, createRhythmReader } from "./design";
import { cm, renderShape, slideShapeText } from "./shape";
import { renderStructure } from "./structure";
import { templateLines, templateSampleLines } from "./template";
import type { QuireAiSlidesLayoutProblem, QuireAiSlidesSlide, QuireAiSlidesSnapshot } from "../types";

/** Short ids for slides (`s1`), shapes (`b1`) and repeated items (`u1`), stable while the object exists. */
export interface QuireAiSlidesIdentity {
  /** @param key - Slide key. @returns Its id, allocated on first sight. */
  slide(key: string): string;
  /** @param key - Slide key. @param shape - Shape id. @returns Its block id, allocated on first sight. */
  shape(key: string, shape: number): string;
  /** @param id - Slide or block id. @returns What it names, or undefined for an unknown id. */
  resolve(id: string): { readonly slide: string; readonly shape: number | null } | undefined;
  /**
   * @param id - Slide id not yet given out, such as `s6` while five are.
   * @returns Which new slide it will name, counted from 0 in the order slides are seen next, or undefined.
   */
  upcoming(id: string): number | undefined;
  /**
   * @param key - Slide key.
   * @param anchor - Shape the repeated items are kept by.
   * @returns Their unit id, such as `u1`, allocated on first sight.
   */
  unit(key: string, anchor: number): string;
  /** @param id - Unit id such as `u1`, or item id such as `u1.2`. @returns Its slide, anchor and item counted from 0. */
  resolveUnit(id: string): { readonly slide: string; readonly anchor: number; readonly item: number | null } | undefined;
}

/** @returns A fresh identity table for one document SDK. */
export function createQuireAiSlidesIdentity(): QuireAiSlidesIdentity {
  const slides = new Map<string, string>();
  const shapes = new Map<string, string>();
  const reverse = new Map<string, { slide: string; shape: number | null }>();
  const units = new Map<string, string>();
  const unitReverse = new Map<string, { slide: string; anchor: number }>();
  return {
    slide(key) {
      let id = slides.get(key);
      if (id === undefined) {
        slides.set(key, id = `s${slides.size + 1}`);
        reverse.set(id, { slide: key, shape: null });
      }
      return id;
    },
    shape(key, shape) {
      const composite = `${key}#${shape}`;
      let id = shapes.get(composite);
      if (id === undefined) {
        shapes.set(composite, id = `b${shapes.size + 1}`);
        reverse.set(id, { slide: key, shape });
      }
      return id;
    },
    resolve: id => reverse.get(id),
    upcoming(id) {
      const number = /^s([1-9]\d*)$/u.exec(id)?.[1];
      const index = number === undefined ? -1 : Number(number) - slides.size - 1;
      return index >= 0 ? index : undefined;
    },
    unit(key, anchor) {
      const composite = `${key}#${anchor}`;
      let id = units.get(composite);
      if (id === undefined) {
        units.set(composite, id = `u${units.size + 1}`);
        unitReverse.set(id, { slide: key, anchor });
      }
      return id;
    },
    resolveUnit(id) {
      const match = /^(u[0-9]+)(?:\.([0-9]+))?$/u.exec(id);
      const unit = match === null ? undefined : unitReverse.get(match[1]!);
      if (unit === undefined) return undefined;
      return { ...unit, item: match![2] === undefined ? null : Number(match![2]) - 1 };
    }
  };
}

/**
 * @param problem - Layout defect.
 * @param block - Block id of a shape of the slide.
 * @returns The defect in one line, naming the blocks and the overrun.
 */
function problemLine(problem: QuireAiSlidesLayoutProblem, block: (shape: number) => string): string {
  const [first, second] = problem.shapes.map(block);
  const by = `${cm(problem.amount)}cm`;
  switch (problem.kind) {
    case "overflow": return `[${first}] text runs ${by} past its text box${overflowSize(problem)}`;
    case "overlap": return `[${first}] text overlaps [${second}] by ${by}`;
    case "outside-container": return `[${first}] text runs ${by} outside the box behind it [${second}]`;
    case "off-slide": return `[${first}] runs ${by} off the slide`;
    case "crosses-line": return `[${second}] line runs ${by} through the text of [${first}]; move one of them, or remove the line if nothing needs it`;
  }
}

/**
 * Renders a slide with its shapes and notes.
 * @param slide - Slide.
 * @param index - Position counted from 0.
 * @param identity - Id table.
 * @param rhythm - Note on the deck's rhythm at this slide, if any.
 * @param details - Whether drawings list every part.
 * @returns View lines.
 */
function renderSlide(slide: QuireAiSlidesSlide, index: number, identity: QuireAiSlidesIdentity, rhythm?: string, details?: boolean): string[] {
  const flags = [slide.layout === null ? "" : ` layout "${slide.layout}"`, slide.hidden ? " hidden" : ""].join("");
  const lines = [`[${identity.slide(slide.key)}] Slide ${index + 1}${flags}`];
  if (slide.structure !== undefined) lines.push(...renderStructure(slide, slide.structure, identity, details));
  else for (const shape of slide.shapes) lines.push(...renderShape(identity.shape(slide.key, shape.id), shape));
  lines.push(...renderBuilds(slide, identity));
  if (slide.notes.length > 0) lines.push(`  notes: ${slide.notes.replaceAll("\n", "<br/>")}`);
  return [...lines, ...slideDiagnostics(slide, identity, rhythm)];
}

/**
 * @param slide - Measured slide, including neighbours of any changed text.
 * @param identity - Persistent ids for objects named in the diagnostics.
 * @param rhythm - Advice about consecutive slides when reviewing the whole layout.
 * @returns Measured defects and design advice for both full reads and edit receipts.
 */
export function slideDiagnostics(slide: QuireAiSlidesSlide, identity: QuireAiSlidesIdentity, rhythm?: string): string[] {
  const lines: string[] = [];
  // Defects close the slide, so the model sees what to fix after reading what is there.
  const problems = slide.problems ?? [];
  if (problems.length > 0) lines.push("  layout problems:", ...problems.map(problem => `    - ${problemLine(problem, shape => identity.shape(slide.key, shape))}`));
  // Advice follows the defects: the model fixes defects first and weighs these.
  const notes = [...(slide.design?.facts ?? []).map(fact => designNoteLine(fact, shape => identity.shape(slide.key, shape), shapes => nameShapes(slide, identity, shapes))), ...(rhythm ? [rhythm] : [])];
  if (notes.length > 0) lines.push("  design notes:", ...notes.map(note => `    - ${note}`));
  return lines;
}

/** Options of a view. */
export interface QuireAiSlidesViewOptions {
  /** Only slide text, table rows, chart data and notes, without editing metadata. */
  readonly textOnly?: boolean | undefined;
  /** Slide id to start at. */
  readonly from?: string | undefined;
  /** Maximum slides listed. */
  readonly limit?: number | undefined;
  /** Only these slide keys. */
  readonly only?: ReadonlySet<string> | undefined;
  /** Whether to state the deck's brief, storyline, design language, directions and pictures; true when left out. */
  readonly header?: boolean | undefined;
  /** Whether drawings list every part with its frame; by default their parts share one line. */
  readonly details?: boolean | undefined;
}

/** A rendered view. */
export interface QuireAiSlidesView {
  /** View text. */
  readonly text: string;
  /** Slides listed. */
  readonly listed: number;
  /** Slides in the deck. */
  readonly total: number;
  /** Slide id to continue with, when slides were left out. */
  readonly next?: string | undefined;
}

/**
 * @param snapshot - Deck.
 * @returns The lines that state the deck as a whole: brief, storyline, design language, directions and pictures.
 */
export function deckHeader(snapshot: QuireAiSlidesSnapshot): string[] {
  const lines: string[] = [];
  if (snapshot.brief !== undefined) lines.push(briefLine(snapshot.brief));
  if (snapshot.plan) lines.push(...planLines(snapshot.plan));
  if (snapshot.template) lines.push(...templateLines(snapshot.template));
  if (snapshot.design) lines.push(...designLines(snapshot.design));
  else if (snapshot.design === null) lines.push("No design language recorded for this deck.");
  if (snapshot.directions?.length) lines.push(...directionLines(snapshot.directions));
  if (snapshot.pictures) lines.push("Pictures can be generated for this deck: an image object with a prompt is filled with a generated picture in the background, and slide_look waits for the pictures of the slides it shows; use one where a photo or illustration shows the point better than shapes and icons.");
  else lines.push("Pictures cannot be generated here; where the edit tool offers drawn illustrations, draw characters and scenes yourself, as a story or a children's lesson needs them.");
  return lines;
}

/**
 * Renders the deck view the model reads and edits by id.
 * @param snapshot - Deck.
 * @param identity - Id table.
 * @param options - Paging and filtering.
 * @returns View.
 */
export function renderQuireAiSlidesView(snapshot: QuireAiSlidesSnapshot, identity: QuireAiSlidesIdentity, options: QuireAiSlidesViewOptions = {}): QuireAiSlidesView {
  const limit = options.limit ?? 60;
  const start = options.from === undefined ? 0 : snapshot.slides.findIndex(slide => identity.slide(slide.key) === options.from);
  if (start < 0) throw new RangeError(`Slide ${options.from} no longer exists.`);
  const lines: string[] = [];
  if (!options.textOnly) {
    lines.push(`Slide size ${cm(snapshot.size.width)}×${cm(snapshot.size.height)}cm; ${snapshot.slides.length} slide(s).`);
    if (options.header !== false) lines.push(...deckHeader(snapshot));
    if (snapshot.template) lines.push(...templateSampleLines(snapshot.template, identity));
  }
  let listed = 0;
  let next: string | undefined;
  const rhythm = createRhythmReader(snapshot);
  for (let index = start; index < snapshot.slides.length; index += 1) {
    const slide = snapshot.slides[index]!;
    if (options.only !== undefined && !options.only.has(slide.key)) continue;
    if (listed === limit) { next = identity.slide(slide.key); break; }
    if (options.textOnly) {
      lines.push(`[${identity.slide(slide.key)}] Slide ${index + 1}${slide.hidden ? " hidden" : ""}`);
      for (const shape of slide.shapes) lines.push(...slideShapeText(shape));
      if (slide.notes) lines.push(`notes: ${slide.notes}`);
    } else lines.push(...renderSlide(slide, index, identity, rhythm(index), options.details));
    listed += 1;
  }
  return { text: lines.join("\n"), listed, total: snapshot.slides.length, ...(next === undefined ? {} : { next }) };
}
