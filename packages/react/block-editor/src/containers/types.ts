import type { bindBlockContainers } from "@quirekit/block-editor/controls";

/** The document-local interaction owner, shared by context menus and retained headers. */
export type BlockContainerHost = ReturnType<typeof bindBlockContainers>;
