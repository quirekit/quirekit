import { itemGroups, itemsAnchor, type QuireAiSlidesItems } from "../view/structure";
import { Refusal, requireShape, requireSlide, shapeName, type QuireAiSlidesPlanScope } from "./targets";
import type { QuireAiSlidesPlannedStep } from "./plan";
import type { QuireAiSlidesShape } from "../types";

/**
 * Plans removing slides, shapes and repeated items. Unit ids stand for every shape of their items; once every item of
 * a unit goes, the lines joining them go too, so no axis is left without what it joined.
 * @param ids - Slide, shape, unit and item ids.
 * @param source - Operation index.
 * @param scope - Deck, ids and commands.
 * @returns Its steps.
 */
export function planDelete(ids: readonly string[], source: number, scope: QuireAiSlidesPlanScope): QuireAiSlidesPlannedStep[] {
  const steps: QuireAiSlidesPlannedStep[] = [];
  const shapes = new Map<string, Set<number>>();
  const add = (slide: string, shape: QuireAiSlidesShape, excerpt: string) => {
    const set = shapes.get(slide) ?? new Set<number>();
    if (set.has(shape.id)) return;
    set.add(shape.id);
    shapes.set(slide, set);
    steps.push({ source, slide, excerpt, step: { kind: "delete_shape", slide, shape: shape.id } });
  };
  for (const id of ids) {
    if (id.startsWith("s")) {
      const slide = requireSlide(scope, id);
      steps.push({ source, slide, excerpt: "删除幻灯片", step: { kind: "delete_slide", slide } });
    } else if (id.startsWith("u")) {
      const { slide, items, item } = requireItems(scope, id);
      const chosen = item === null ? items.items.flat() : items.items[item]!;
      for (const shape of slideShapes(scope, slide, chosen)) add(slide, shape, "删除一组内容");
    } else {
      const { slide, shape } = requireShape(scope, id);
      add(slide, shape, `删除${shapeName(shape)}`);
    }
  }
  for (const [slide, gone] of shapes) {
    const structure = scope.snapshot.slides.find(item => item.key === slide)?.structure;
    for (const items of itemGroups(structure)) {
      if (items.items.flat().every(id => gone.has(id))) for (const shape of slideShapes(scope, slide, items.links)) add(slide, shape, "删除一组内容");
    }
  }
  return steps;
}

/**
 * @param scope - Deck and ids.
 * @param id - Unit or item id.
 * @returns Its slide key, its repeated items and the item counted from 0, or null for the whole unit.
 */
export function requireItems(scope: QuireAiSlidesPlanScope, id: string): { slide: string; items: QuireAiSlidesItems; item: number | null } {
  const resolved = scope.identity.resolveUnit(id);
  const slide = resolved === undefined ? undefined : scope.snapshot.slides.find(item => item.key === resolved.slide);
  const items = resolved === undefined ? undefined : itemGroups(slide?.structure).find(group => itemsAnchor(group) === resolved.anchor);
  if (resolved === undefined || items === undefined) throw new Refusal(`${id} does not exist; read the deck again.`);
  if (resolved.item !== null && resolved.item >= items.items.length) throw new Refusal(`${id} does not exist; that unit has ${items.items.length} items.`);
  return { slide: resolved.slide, items, item: resolved.item };
}

/** @param scope - Deck. @param slide - Slide key. @param ids - Shape ids. @returns Those shapes that exist. */
function slideShapes(scope: QuireAiSlidesPlanScope, slide: string, ids: readonly number[]): QuireAiSlidesShape[] {
  const shapes = scope.snapshot.slides.find(item => item.key === slide)?.shapes ?? [];
  return ids.flatMap(id => shapes.filter(shape => shape.id === id));
}

