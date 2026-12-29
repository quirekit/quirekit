import type { ComponentProps } from "react";
import type { QuireContextMenu } from "@quirekit/ui-react";
import type { MindControls } from "../types";

/** The outline shares canvas commands, focus handoff and errors with its workspace. */
export interface MindOutlineProps extends MindControls {
  /** Context actions projected for the active editor and any host plugins. */ contextItems: NonNullable<ComponentProps<typeof QuireContextMenu>["items"]>;
}
