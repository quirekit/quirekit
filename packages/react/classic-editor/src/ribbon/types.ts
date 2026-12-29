import type { Editor } from "@quirekit/core-react";
import type { ClassicEditorProps } from "../types";

/** UI bindings for a single mounted editing session. */
export interface RibbonProps {
  /** Task queue retained across toolbar and rendering mode changes. */
  tasks: import("@quirekit/classic-editor/shared").ClassicEditorTaskFeedbackRuntime;
  /** The host is using the bottom command surface. */
  compact: boolean;
  /** Destination for the active command panel and its toolbar. */
  editHost: HTMLElement | null;
  /** Mount for the document assistant in the compact title row. */
  setActions: (host: HTMLDivElement | null) => void;
  /** Active document name, shared by file and extension commands. */
  filename: string;
  /** Apply a name already checked by the document header. */
  setFilename: (name: string) => void;
  /** Live instance that owns the document and all commands. */ editor: Editor;
  /** Host options including optional persistence and font sources. */ options: ClassicEditorProps;
  /** Whether to render the standalone document controls. */ workspace: boolean;
  /** Selected light, dark or system preference. */ preference: string;
  /** Switch the workspace theme. */ selectTheme: (choice:string) => void;
  /** Window that owns the product. */ setOwner: (owner:Window | null) => void;
  /** Switch interface language while retaining document content. */ selectLocale: (choice:"en" | "zh-CN") => void;
  /** Status controls for the active preset. */ statusHost: HTMLSpanElement | null;
  /** Shared right-side tool slot for the active preset. */ sidebarHost: HTMLElement | null;
  /** Mount for center-only preset controls. */ rulerHost: HTMLDivElement | null;
  /** Navigation rail visibility on wide screens. */ outline: boolean;
  /** Toggle the standalone outline. */ toggleOutline: () => void;
  /** UI language. */ en: boolean;
  /** Latest revision-bound export context. */ pagination: ReturnType<typeof import("../pages").createPagination>;
  /** Instance media authority. */ media: import("@quirekit/classic-editor/media").ClassicEditorMediaServices;
  /** Instance-local formatting hints. */ hints: {invisible:boolean;hidden:boolean};
  /** Active native renderer. */ backend: "canvas" | "svg";
  /** Switch views without replacing the document. */ switchView?: ((backend: "canvas" | "svg") => void) | undefined;
}

/** Active character and paragraph presentation, read from the command owner. */
export interface TextAppearance {
  /** Font face at the selection. */ family: string;
  /** Size in points. */ points: number | null;
  /** Current foreground. */ color: string;
  /** Current run shading. */ fill: string;
  /** Paragraph style. */ style: string;
  /** Whether to untoggle the current link. */ linked: boolean;
  /** Unordered list state. */ bullets: boolean;
  /** Ordered list state. */ numbers: boolean;
  /** Block quote state. */ quote: boolean;
}
