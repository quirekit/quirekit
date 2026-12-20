import type { QuireAiSlidesLayoutProblem } from "../types";

/**
 * @param problem - The measured overflow of a text box or a sample object.
 * @returns Only the dimensions that need room, rounded up to the next hundredth of a centimetre.
 */
export function overflowSize(problem: Pick<QuireAiSlidesLayoutProblem, "minWidth" | "minHeight">): string {
  const sizes = [];
  if (problem.minWidth) sizes.push(`w≥${Math.ceil(problem.minWidth / 3600) / 100}cm`);
  if (problem.minHeight) sizes.push(`h≥${Math.ceil(problem.minHeight / 3600) / 100}cm`);
  return sizes.length ? ` (allow ${sizes.join(", ")})` : "";
}
