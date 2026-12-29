import { ensureSyntaxTree } from "@quirekit/cm-language";
import { expect } from "vitest";
import { createDocumentState } from "../../mount/state";

/**
 * There is no mounted view to finish the initial time-sliced Markdown parse.
 * @param source - Markdown passed to the block commands.
 * @returns A state with the complete syntax tree available to block lookup.
 */
export function parsedBlockState(source: string) {
  const state = createDocumentState(source, []);
  expect(ensureSyntaxTree(state, state.doc.length, 1000)).not.toBeNull();
  return state.update({}).state;
}
