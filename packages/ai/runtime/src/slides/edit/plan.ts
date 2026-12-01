import type { TSchema } from "typebox";
import { Check } from "typebox/value";
import type { QuireAiSlidesCommandInfo } from "@quirekit/ai-contract";
import { briefQuireAiSchema } from "../../manager/edit/brief";
import type { QuireAiSlidesShape, QuireAiSlidesSnapshot, QuireAiSlidesStep } from "../types";
import { planDelete, requireItems } from "./delete";
import { Refusal, requireShape, requireSlide, shapeName, type QuireAiSlidesPlanScope } from "./targets";

/** A planned step and the operation it came from. */
export interface QuireAiSlidesPlannedStep {
  /** Operation index, from 0. */
  readonly source: number;
  /** Step to run. */
  readonly step: QuireAiSlidesStep;
  /** Slide the step changes, for the result view. */
  readonly slide: string;
  /** What changes, for people reviewing it. */
  readonly excerpt: string;
}

/** An operation that could not be planned. */
export interface QuireAiSlidesFailure {
  /** Operation index, from 0. */
  readonly source: number;
  /** Message naming the operation and the fix. */
  readonly message: string;
}

/** Result of planning a call. */
export interface QuireAiSlidesPlan {
  /** Steps in operation order. */
  readonly steps: readonly QuireAiSlidesPlannedStep[];
  /** Operations refused before writing. */
  readonly failures: readonly QuireAiSlidesFailure[];
  /** Operations that changed nothing because their text does not occur, such as an empty replace_all. */
  readonly empty: readonly number[];
}

/**
 * Plans a call: checks each operation against its own branch, resolves ids against the deck and
 * turns it into editor steps. An operation that fails is reported alone.
 * @param operations - Operations as the model wrote them.
 * @param scope - Deck, ids and commands.
 * @returns Steps and failures.
 */
export function planQuireAiSlidesEdit(operations: readonly unknown[], scope: QuireAiSlidesPlanScope): QuireAiSlidesPlan {
  const steps: QuireAiSlidesPlannedStep[] = [];
  const failures: QuireAiSlidesFailure[] = [];
  const empty: number[] = [];
  operations.forEach((raw, source) => {
    try {
      const planned = planOperation(raw, source, scope);
      if (planned.length === 0) empty.push(source);
      steps.push(...planned);
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      failures.push({ source, message: `Operation ${source + 1}: ${error.message}` });
    }
  });
  return { steps, failures, empty };
}

/**
 * @param raw - One operation.
 * @param source - Its index.
 * @param scope - Deck, ids and commands.
 * @returns Its steps.
 */
function planOperation(raw: unknown, source: number, scope: QuireAiSlidesPlanScope): QuireAiSlidesPlannedStep[] {
  const op = (raw as { op?: unknown } | null)?.op;
  let checked = raw;
  if (!Check(scope.operation, raw)) {
    const known = ["replace", "replace_text", "replace_all", "move", "delete", ...scope.commands.keys()];
    if (typeof op !== "string" || !known.includes(op)) {
      // Names sharing a word with the one written come first, as in setShapeFill for setShapeBackground.
      const words = typeof op === "string" ? op.split(/(?=[A-Z])|_/u).map(word => word.toLowerCase()).filter(word => word.length > 2 && word !== "set") : [];
      const near = known.filter(name => words.some(word => name.toLowerCase().includes(word))).slice(0, 6);
      throw new Refusal(`unknown op ${JSON.stringify(op)};${near.length > 0 ? ` close names: ${near.join(", ")};` : ""} use one of ${known.join(", ")}.`);
    }
    const branch = (scope.operation as { anyOf: TSchema[] }).anyOf.find(item => (item as { properties: { op: { const: unknown } } }).properties.op.const === op);
    // A command that takes one block, given several, runs once for each of them.
    const fields = (branch as { properties?: Record<string, unknown> } | undefined)?.properties ?? {};
    const many = (raw as { blocks?: unknown }).blocks;
    if ("block" in fields && !("blocks" in fields) && Array.isArray(many) && many.length > 0 && (raw as { block?: unknown }).block === undefined) {
      const { blocks: _, ...one } = raw as Record<string, unknown>;
      return many.flatMap(block => planOperation({ ...one, block }, source, scope));
    }
    const placed = branch === undefined ? undefined : placeFields(raw, branch);
    if (placed === undefined || !Check(scope.operation, placed)) {
      throw new Refusal(`${op} does not match its form ${branch === undefined ? "" : briefQuireAiSchema(branch, { depth: 3, comments: false })}; call document_help with ["${op}"] for the full parameters.`);
    }
    checked = placed;
  }
  const operation = checked as Record<string, unknown> & { op: string };
  switch (operation.op) {
    case "replace": {
      const { slide, shape } = requireShape(scope, String(operation.block), ["text"]);
      return [{ source, slide, excerpt: `${shapeName(shape)}：${String(operation.text)}`, step: { kind: "replace", slide, shape: shape.id, text: String(operation.text) } }];
    }
    case "replace_text": {
      const { slide, shape } = requireShape(scope, String(operation.block), ["text"]);
      const find = String(operation.find);
      const occurrence = typeof operation.occurrence === "number" ? operation.occurrence : 1;
      if (occurrences(shape.text, find) < occurrence) throw new Refusal(`${JSON.stringify(find)} is not in ${String(operation.block)}${occurrence > 1 ? ` ${occurrence} times` : ""}; copy the text exactly from the view.`);
      return [{ source, slide, excerpt: `${find} → ${String(operation.replace)}`, step: { kind: "replace_text", slide, shape: shape.id, find, replace: String(operation.replace), occurrence: occurrence - 1 } }];
    }
    case "replace_all": {
      const find = String(operation.find);
      const replace = String(operation.replace);
      return scope.snapshot.slides.flatMap(slide => slide.shapes
        .filter(shape => shape.kind === "text" && shape.text.includes(find))
        .map((shape): QuireAiSlidesPlannedStep => ({ source, slide: slide.key, excerpt: `${find} → ${replace}`, step: { kind: "replace_all", slide: slide.key, shape: shape.id, find, replace } })));
    }
    case "move": {
      const slide = requireSlide(scope, String(operation.slide));
      const to = Number(operation.to) - 1;
      if (to >= scope.snapshot.slides.length) throw new Refusal(`position ${to + 1} is past the last slide (${scope.snapshot.slides.length}).`);
      return [{ source, slide, excerpt: `移到第 ${to + 1} 页`, step: { kind: "move_slide", slide, to } }];
    }
    case "delete":
      return planDelete(operation.blocks as string[], source, scope);
    default:
      return [planCommand(operation, source, scope)];
  }
}

/**
 * Resolves the target of a described command and converts ordinal parameters to 0-based values.
 * @param operation - Command operation.
 * @param source - Its index.
 * @param scope - Deck, ids and commands.
 * @returns Its step.
 */
function planCommand(operation: Record<string, unknown> & { op: string }, source: number, scope: QuireAiSlidesPlanScope): QuireAiSlidesPlannedStep {
  const info = scope.commands.get(operation.op)!;
  const target = info.target ?? "document";
  let slide: string | null = null;
  let shape: number | null = null;
  let shapes: readonly number[] | undefined;
  let text: string | null = null;
  let created: number | undefined;
  if (target === "shape" && info.group && String(operation.block).startsWith("u")) {
    const group = requireItems(scope, String(operation.block));
    slide = group.slide;
    shapes = group.item === null ? group.items.items.flat() : group.items.items[group.item]!;
    shape = shapes[0] ?? null;
  } else if (target === "shape" || target === "text") {
    const found = requireShape(scope, String(operation.block), info.kinds);
    slide = found.slide;
    shape = found.shape.id;
    if (target === "text" && typeof operation.text === "string") {
      if (!found.shape.text.includes(operation.text)) throw new Refusal(`${JSON.stringify(operation.text)} is not in ${String(operation.block)}; copy the text exactly from the view.`);
      text = operation.text;
    }
  } else if (typeof operation.slide === "string") {
    // A slide id not yet given out names a slide this call adds; the editor matches it to the slides added in order.
    const id = operation.slide;
    created = scope.identity.resolve(id) === undefined ? scope.identity.upcoming(id) : undefined;
    if (created === undefined) slide = requireSlide(scope, id);
  }
  const params = { ...(operation.params as Record<string, unknown> | undefined ?? {}) };
  for (const name of info.ordinals ?? []) if (typeof params[name] === "number") params[name] = (params[name] as number) - 1;
  const anchor = slide ?? scope.snapshot.slides.at(-1)?.key ?? "";
  return { source, slide: anchor, excerpt: commandExcerpt(info, params), step: { kind: "command", name: operation.op, params, target: { slide, shape, text, ...(shapes === undefined ? {} : { shapes }), ...(created === undefined ? {} : { created }) } } };
}

/**
 * @param info - Described command.
 * @param params - Its parameters.
 * @returns What review cards show for it: the people-facing name with the text it writes, or the description when the
 *   editor gives no name.
 */
function commandExcerpt(info: QuireAiSlidesCommandInfo, params: Readonly<Record<string, unknown>>): string {
  if (info.label === undefined) return info.description;
  const text = typeof params.text === "string" ? params.text : typeof params.title === "string" ? params.title : "";
  const line = text.split("\n")[0]!.trim();
  return line === "" ? info.label : `${info.label}：${line.length > 40 ? `${line.slice(0, 40)}…` : line}`;
}

/** @param text - Text. @param find - Needle. @returns Non-overlapping occurrences. */
function occurrences(text: string, find: string): number {
  return text.split(find).length - 1;
}

/**
 * Puts fields an operation wrote at the wrong level where its form has them: parameters written beside the target go
 * into params, a target written inside params comes out beside them, and a single block to delete joins blocks. The
 * values stay as written, so the result still has to match the form.
 * @param raw - Operation as the model wrote it.
 * @param branch - Form of its op.
 * @returns The operation with its fields in place, or undefined when it is not an object.
 */
function placeFields(raw: unknown, branch: TSchema): Record<string, unknown> | undefined {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const operation: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  const fields = (branch as { properties?: Record<string, unknown> }).properties ?? {};
  if (operation.op === "delete" && typeof operation.block === "string") {
    if (!Array.isArray(operation.blocks)) operation.blocks = [operation.block];
    delete operation.block;
  }
  if (!("params" in fields)) return operation;
  const given = operation.params;
  const params: Record<string, unknown> = given !== null && typeof given === "object" && !Array.isArray(given) ? { ...(given as Record<string, unknown>) } : {};
  for (const key of Object.keys(fields)) {
    if (key === "op" || key === "params" || params[key] === undefined || operation[key] !== undefined) continue;
    operation[key] = params[key];
    delete params[key];
  }
  for (const key of Object.keys(operation)) {
    if (key in fields) continue;
    if (params[key] === undefined) params[key] = operation[key];
    delete operation[key];
  }
  if (Object.keys(params).length > 0 || given !== undefined) operation.params = params;
  return operation;
}
