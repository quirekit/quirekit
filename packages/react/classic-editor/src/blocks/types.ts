import type { ReactNode } from "react";
import type { QuireKitToolbarEntry } from "@quirekit/ui-react";
import type { createClassicBlockRail } from "@quirekit/classic-editor/shared";

/** One captured structural command owner, discarded with the workspace. */
export type Rail = ReturnType<typeof createClassicBlockRail>;
/** Exact destination for feature-owned insertions, revalidated on dispatch. */
export type ClassicBlockDestination = NonNullable<ReturnType<Rail["insertionTarget"]>>;
/** Enabled action with an optional submenu owned by the feature. */
export type ClassicBlockChoice = Pick<QuireKitToolbarEntry,"value"|"label"|"icon"|"disabled"|"pressed"> & {
  readonly run: () => boolean;
  readonly group?: "general" | "control";
  readonly picker?: ReactNode;
};

/** Native contributions projected only while the structural menu is visible. */
export interface ClassicBlockMenu {
  /** Extra structural commands such as lists. */
  readonly types: readonly ClassicBlockChoice[];
  /** Color and paragraph controls backed by the product toolbar. */
  readonly formatting?: ReactNode;
  /** Optional review commands after the structural group. */
  readonly review?: ReactNode;
  /** Insertion choices tied to the captured boundary. */
  readonly insert: (target: ClassicBlockDestination, query: string) => readonly ClassicBlockChoice[];
}
