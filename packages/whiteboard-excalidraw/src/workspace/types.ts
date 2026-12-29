import type { ExcalidrawImperativeAPI, LibraryItems } from "@excalidraw/excalidraw/types";
import type { ExcalidrawEmbeddableElement } from "@excalidraw/excalidraw/element/types";

/** Stable instance port shared by the optional canvas panels. */
export interface PanelProps {
  /** Access the API only in a mounted component or command. */
  readonly current: () => ExcalidrawImperativeAPI;
  /** Return keyboard commands to this board after inserting a selection. */
  readonly focus: () => void;
  /** Recheck permissions after an asynchronous import. */
  readonly editable: () => boolean;
  /** Host language, shared by all canvas contributions. */
  readonly english: boolean;
  /** Canvas document for local files and storage. */
  readonly owner: Document;
  /** Personal items updated by the native selection command or an explicit import. */
  readonly items: LibraryItems;
  /** True while browser storage cannot save the library. */
  readonly temporary: boolean;
}

/** Renderer input never authorizes navigation from document content alone. */
export interface WebsiteProps {
  /** Native frame, including its URL. */
  readonly element: ExcalidrawEmbeddableElement;
  /** The user is interacting with this specific frame. */
  readonly active: boolean;
  /** Current display locale. */
  readonly english: boolean;
  /** Restrict interactive frames to the host's exact HTTPS origins. */
  readonly origins: readonly string[] | undefined;
}
