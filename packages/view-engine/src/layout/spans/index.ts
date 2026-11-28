export { createQuireSpannedContainerBox, readQuireLayoutBoxSpans } from "./box-spans";
export { appendQuireChildSpan, compactQuireChildSpans, matchQuireChildSpans } from "./build";
export {
  createQuireSpannedContainerInput,
  hasQuireBlockInputChildren,
  readQuireBlockInputSpans,
  someQuireUnstableChildInput
} from "./input-spans";
export { readQuireChildSpanOriginId } from "./identity";
export { createQuireChildSpanList } from "./list";
export { createQuireSpanOriginIndex, type QuireSpanOriginIndex } from "./origin-index";
export type {
  QuireChildSpan,
  QuireChildSpanList,
  QuireChildSpanListOptions,
  QuireChildSpanMatch,
  QuireChildSpanOrigin,
  QuireChildSpanPlacement,
  QuireChildSpanWork
} from "./types";
