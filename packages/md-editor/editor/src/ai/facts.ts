import { describeContainersForAi } from "@quirekit/msfe-markdown-extras";
import { defaultHighlight, highlightColors, highlightContainerName } from "../highlight/attributes";

/**
 * Named containers plus the highlight block, which the product adds to them, as AI core source-block facts.
 * @param types - Container names the editor registers.
 * @returns Facts for `addAiCapabilities`.
 */
export function highlightAiCapabilities(types: readonly string[]): readonly unknown[] {
  const facts = describeContainersForAi(types.filter(type => type !== highlightContainerName));
  if (!types.includes(highlightContainerName)) return facts;
  return [...facts, { kind: "source-block", names: ["CustomContainer"], syntax: [{
    name: "Highlight",
    example: `::: ${highlightContainerName} {emoji=${defaultHighlight.emoji} color=${defaultHighlight.color}}\nThe point to stand out\n:::`,
    description: `a tinted block led by an emoji, for a key point, takeaway or summary; color is one of ${highlightColors.join(", ")}, and emoji any single emoji.`
  }] }];
}
