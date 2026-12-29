/**
 * Models whose input price rises with request length, with the usable context that stays in the lower tier. Long
 * conversations send their whole context on every step, so crossing the line multiplies the cost of a task.
 */
const lowerPriceTier: Readonly<Record<string, number>> = {
  // 256K input and below; checked 2026-12-22 against the model's pricing page.
  "qwen3.7-plus": 256_000
};

/** @param model - Provider model id, possibly prefixed by a gateway. @returns Suggested usable context in tokens, when the model has one. */
export function quireAiSuggestedContextTokens(model: string): number | undefined {
  return lowerPriceTier[model.slice(model.lastIndexOf("/") + 1).toLowerCase()];
}
