import type { ReactNode } from "react";
import type { MdEditorPanel, MdEditorPanelContext } from "@quirekit/md-editor/controls";
import type { MdEditorAi as MdAssistant } from "../types";

/** Shared contributions with a React render function for MdEditor. */
export type MdEditorAi = MdAssistant<Omit<MdEditorPanel, "mount"> & {
  /** @param context - Attached editor and frame controls. @returns A retained native conversation. */
  render(context: MdEditorPanelContext): ReactNode;
}>;
