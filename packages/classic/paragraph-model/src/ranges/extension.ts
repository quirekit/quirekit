import { Extension } from "@quirekit/core";
import { Plugin, type EditorView, type Slice } from "@quirekit/pm";
import { keepWholeWordRanges, reachWordRangeEnds } from "./clipboard";

/** Copies take ranges along whose text is all selected. */
const WordRangeEnds = Extension.create({
  name: "wordRangeEnds",
  // Before every other rule, since it copies anew what they have yet to work on.
  priority: 10_000,
  /** @returns The rule that comes first. */
  addProseMirrorPlugins() {
    return [new Plugin({ props: {
      transformCopied: (slice: Slice, view: Pick<EditorView, "state">) => reachWordRangeEnds(slice, view.state.selection)
    } })];
  }
});

/** Copies and pastes bring ranges, such as bookmarks, only whole. */
export const WordRanges = Extension.create({
  name: "wordRanges",
  // After the features' own rules, which may leave out more of the copy.
  priority: 1,
  /** @returns The rule that comes first. */
  addExtensions() {
    return [WordRangeEnds];
  },
  /** @returns The clipboard rule of all ranges. */
  addProseMirrorPlugins() {
    return [new Plugin({ props: {
      transformCopied: (slice: Slice) => keepWholeWordRanges(slice, true),
      transformPasted: (slice: Slice) => keepWholeWordRanges(slice)
    } })];
  }
});
