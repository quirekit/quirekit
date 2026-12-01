import { itemGroups, itemsAnchor } from "./structure";
import type { QuireAiSlidesSlide } from "../types";
import type { QuireAiSlidesIdentity } from "./view";

/**
 * Names a set of shapes as the view reads them: a whole unit of items as `[u1]`, a whole item as `[u1.2]`, and any other
 * shape by its block id.
 * @param slide - Slide with its structure.
 * @param identity - Id table.
 * @param shapes - Shape ids.
 * @returns Names, space separated.
 */
export function nameShapes(slide: QuireAiSlidesSlide, identity: QuireAiSlidesIdentity, shapes: readonly number[]): string {
  const left = new Set(shapes);
  const names: string[] = [];
  const covered = (ids: readonly number[]) => ids.length > 0 && ids.every(id => left.has(id));
  for (const group of itemGroups(slide.structure)) {
    const unit = identity.unit(slide.key, itemsAnchor(group));
    const members = group.items.flat();
    if (covered(members)) {
      names.push(`[${unit}]`);
      for (const id of members) left.delete(id);
      continue;
    }
    group.items.forEach((item, index) => {
      if (!covered(item)) return;
      names.push(`[${unit}.${index + 1}]`);
      for (const id of item) left.delete(id);
    });
  }
  for (const id of shapes) if (left.has(id)) names.push(`[${identity.shape(slide.key, id)}]`);
  return names.join(" ");
}

/**
 * Renders a slide's show order in one line: what plays as the slide comes in, then each click with what comes in and
 * the effects, emphasis and exits named as such.
 * @param slide - Slide with its builds.
 * @param identity - Id table.
 * @returns The line, or none for a slide without animation.
 */
export function renderBuilds(slide: QuireAiSlidesSlide, identity: QuireAiSlidesIdentity): string[] {
  const builds = slide.builds ?? [];
  if (builds.length === 0) return [];
  const moments: { shapes: number[]; effects: Set<string> }[] = [];
  let click = 0;
  for (const step of builds) {
    if (step.start === "click") click += 1;
    const moment = moments[click] ?? (moments[click] = { shapes: [], effects: new Set() });
    for (const shape of step.shapes) if (!moment.shapes.includes(shape)) moment.shapes.push(shape);
    const effect = step.effect ?? step.kind;
    moment.effects.add(step.kind === "entrance" || step.kind === "other" ? effect : `${effect} (${step.kind})`);
  }
  const parts = moments.flatMap((moment, index) => moment === undefined ? []
    : [`${index === 0 ? "as the slide comes in" : `click ${index}`}: ${nameShapes(slide, identity, moment.shapes)} ${[...moment.effects].join(", ")}`]);
  return [`  builds, ${click} click(s): ${parts.join("; ")}`];
}
