import type { MdEditorExtensionOptions, MdEditorLocale, MdEditorOptions, MdEditorView } from "../types";
import type { MdDocumentLinks } from "../commands/types";
import type { AnyExtension, ComponentViewRenderer, MsfeNodeViewRenderer } from "@quirekit/msfe-core";
import type { HeadingFoldControlProps } from "@quirekit/msfe-heading";
import type { ContainerControlProps, PreviewControlProps, PreviewOptions } from "@quirekit/msfe-markdown-extras";
import type { MdHighlightIconProps } from "../highlight/types";

/** The UI host supplies only the framework's native rendering adapters. */
export interface MdControlRenderers {
  /** Toggle a source heading without changing its text. */
  readonly heading: ComponentViewRenderer<HeadingFoldControlProps>;
  /** Update the task marker at its mapped position. */
  readonly task: MsfeNodeViewRenderer;
  /** Change the info string and copy the live fenced body. */
  readonly code: MsfeNodeViewRenderer;
  /** Show the resource resolved by the product image extension. */
  readonly image: MsfeNodeViewRenderer;
  /** Open and close a details container. */
  readonly disclosure: ComponentViewRenderer<ContainerControlProps>;
  /** Select the emoji of a highlighted paragraph. */
  readonly highlight: ComponentViewRenderer<MdHighlightIconProps>;
  /** Show loading and retry states of asynchronous previews. */
  readonly preview: ComponentViewRenderer<PreviewControlProps>;
}

/** Host capabilities available at the moment a file task starts. */
export interface MdFileHost {
  /** Word converter and per-document export rules. */
  readonly docx?: false | import("../docx/types").MdDocxOptions | undefined;
  /** Installed formats, resolved by identity. */
  readonly exporters?: readonly import("../export/types").MdExporter[] | undefined;
  /** Optional library for explicit style selection. */
  readonly templates?: import("@quirekit/export-template").ExportTemplateProvider | undefined;
}

/** Resources captured by a file task for the lifetime of its preview. */
export interface MdFileConversion {
  /** Original source and selected format. */ readonly intent: import("../vue/files/types").MdFileIntent;
  /** Permission to convert Word documents, when installed. */ readonly converter?: import("../docx/types").MdDocxConverter | undefined;
  /** Image, template and loss rules. */ readonly policy: import("../docx/types").MdDocxPolicy;
  /** Syntax installed in this document. */ readonly features: import("../types").MdEditorExtensionOptions;
  /** Browser document for paginated export. */ readonly ownerDocument: Document;
  /** User-selected Word file on import. */ readonly file?: File | undefined;
  /** Cancellation shared by style lookup, links and conversion. */ readonly signal: AbortSignal;
}

/** Native workspaces receive the same mapped requests and commit guards from MSFE. */
export interface MdGraphicAdapters {
  /** Inline data editor. */ readonly render: NonNullable<import("@quirekit/msfe-data-view").MsfeDataViewOptions["render"]>;
  /** New data table. */ readonly dataView: NonNullable<import("@quirekit/msfe-data-view").MsfeDataViewOptions["open"]>;
  /** Mind map editor. */ readonly mindMap: NonNullable<import("@quirekit/msfe-mind-map").MsfeMindMapOptions["open"]>;
  /** Flowchart editor. */ readonly flowchart: NonNullable<import("@quirekit/msfe-flowchart").MsfeFlowchartOptions["open"]>;
  /** Drawing editor. */ readonly whiteboard: NonNullable<import("@quirekit/msfe-whiteboard").MsfeWhiteboardOptions["open"]>;
  /** Rename a drawing without changing its strokes. */ readonly rename: NonNullable<import("@quirekit/msfe-whiteboard").MsfeWhiteboardOptions["open"]>;
}

/** Shared mount policy for both native Markdown workspaces. */
interface MdWorkspaceSettings extends Omit<MdEditorExtensionOptions, "view">,
  Pick<MdEditorOptions, "codeLanguages" | "markdown" | "label" | "readOnly"> {
  /** Reading overlays the initial editable document. */
  readonly view?: MdEditorView;
  /** Recognize host references without replacing an explicit link extension. */
  readonly documentLinks?: MdDocumentLinks;
  /** Use an empty string to suppress writing hints. */
  readonly placeholder?: string;
  /** Omit the block controls and their listeners when disabled. */
  readonly blockControls?: boolean;
}

/** Optional inputs can be absent or materialized as undefined by a host prop resolver. */
export type MdWorkspaceOptions = { readonly [K in keyof MdWorkspaceSettings]?: MdWorkspaceSettings[K] | undefined };

/** Native presenters and host-owned callbacks captured for one source session. */
export interface MdWorkspaceBindings {
  /** Resolved editor language. */
  readonly locale: MdEditorLocale;
  /** Presenters bound to this framework. */
  readonly controls: MdControlRenderers;
  /** Graphic dialogs and embeds. */
  readonly graphics: MdGraphicAdapters;
  /** Viewport measurement bound to the mounted chrome. */
  readonly viewport: AnyExtension;
  /** Dispatch through the same command path as a toolbar click. */
  readonly shortcut: (id: string) => boolean;
  /** Slash menu trigger bound to the current overlays. */
  readonly slash: AnyExtension;
  /** Create handles for this document only when enabled. */
  readonly blocks: () => AnyExtension;
  /** Native document properties presenter, when supplied separately. */
  readonly properties?: AnyExtension;
  /** Optional comment workspace integrations. */
  readonly comments?: readonly AnyExtension[];
  /** Mention and document lookup triggers. */
  readonly pickers: readonly AnyExtension[];
  /** Open a preview source dialog. */
  readonly edit: NonNullable<PreviewOptions["edit"]>;
}
