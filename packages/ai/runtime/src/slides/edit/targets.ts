import type { TSchema } from "typebox";
import type { QuireAiSlidesCommandInfo } from "@quirekit/ai-contract";
import type { QuireAiSlidesShape, QuireAiSlidesSnapshot } from "../types";
import type { QuireAiSlidesIdentity } from "../view/view";

/** Refusal of one operation. */
export class Refusal extends Error {}

/** Facts planning reads. */
export interface QuireAiSlidesPlanScope {
  /** Deck as the model last read it. */
  readonly snapshot: QuireAiSlidesSnapshot;
  /** Id table. */
  readonly identity: QuireAiSlidesIdentity;
  /** Described commands. */
  readonly commands: ReadonlyMap<string, QuireAiSlidesCommandInfo>;
  /** Strict operation union. */
  readonly operation: TSchema;
}

/**
 * @param scope - Deck and ids.
 * @param id - Slide id.
 * @returns Slide key.
 */
export function requireSlide(scope: QuireAiSlidesPlanScope, id: string): string {
  const resolved = scope.identity.resolve(id);
  if (resolved === undefined || resolved.shape !== null || !scope.snapshot.slides.some(slide => slide.key === resolved.slide)) {
    throw new Refusal(`slide ${id} does not exist; read the deck again.`);
  }
  return resolved.slide;
}

/**
 * @param scope - Deck and ids.
 * @param id - Block id.
 * @param kinds - Kinds the shape must be.
 * @returns Slide key and shape.
 */
export function requireShape(scope: QuireAiSlidesPlanScope, id: string, kinds?: readonly string[]): { slide: string; shape: QuireAiSlidesShape } {
  const resolved = scope.identity.resolve(id);
  const shape = resolved?.shape === null || resolved === undefined ? undefined
    : scope.snapshot.slides.find(slide => slide.key === resolved.slide)?.shapes.find(item => item.id === resolved.shape);
  if (resolved === undefined || shape === undefined) throw new Refusal(`${id} does not exist; read the deck again.`);
  if (kinds !== undefined && !kinds.includes(shape.kind)) throw new Refusal(`${id} is a ${shape.kind}; this operation takes ${kinds.join(", ")}.`);
  return { slide: resolved.slide, shape };
}

/** Names of shape kinds for people. */
const kindNames: Partial<Record<QuireAiSlidesShape["kind"], string>> = { connector: "线条", picture: "图片", table: "表格", chart: "图表", group: "组合", media: "媒体" };

/** @param shape - Shape. @returns Its name for people. */
export function shapeName(shape: QuireAiSlidesShape): string {
  if (shape.placeholder === "title" || shape.placeholder === "ctrTitle") return "标题";
  if (shape.placeholder === "subTitle") return "副标题";
  if (shape.pending !== undefined || shape.failed !== undefined) return "配图";
  return kindNames[shape.kind] ?? (shape.text === "" && shape.form !== undefined ? "形状" : "文本框");
}

