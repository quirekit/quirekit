import "./augmentation";

export { bringsWordResourceProblem, checkWordResources, describe as describeWordResourceProblem } from "./check";
export type { WordResourceProblem } from "./check";
export { isWordResourceCleanup, removeUnusedWordResources } from "./cleanup";
export { claimWordRecords, mapCopiedWordRecords, readCopiedWordRecords } from "./clipboard/claim";
export type { CopiedWordContent, WordRecordClaim } from "./clipboard/claim";
export { mapCopiedWordStories, readCopiedWordStory } from "./clipboard/transport";
export { WordResources } from "./extension";
export { mapNodes as mapWordNodes, withAttrs as withWordNodeAttrs } from "./nodes";
export { isWholeWordStories } from "./place";
export { createWordResourceTable, readWordResourceTable } from "./table";
export type * from "./types";
