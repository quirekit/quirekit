import type { QuireKitEmptyStateScene } from "../empty-state";
import type { QuireKitResultStatus } from "../result/types";

/** Artwork shared by the empty state and result adapters. */
export type DisplayIllustration = QuireKitEmptyStateScene | QuireKitResultStatus;

/** One native SVG primitive with its SVG attributes, in paint order. */
export type DisplayShape = readonly [tag: "path" | "circle" | "rect", attributes: Readonly<Record<string, string>>];
