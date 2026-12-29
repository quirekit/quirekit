import type { Node } from "@quirekit/pm";
import type { WordTableMap } from "@quirekit/classic-table-model";
import type { Editor } from "@quirekit/core";

/** Native table selection captured from the host editor. */
export interface BlockTableMenuProps {
  /** Extend the contextual table tools without replacing the selection controller. */
  toolbarPlugins?: readonly import("@quirekit/editor-ui-react").EditorToolbarPlugin<Editor>[];
  /** Active continuous document. */ editor: Editor;
  /** Position rails inside this scrolling element. The built-in Block workspaces are detected automatically. */
  viewport?: HTMLElement;
  /** Additional host write policy. */ editable?: boolean;
  /** Additional document-specific visibility rule. */ visible?: (map: WordTableMap, doc: Node) => boolean;
  /** Language override. */ locale?: string;
}
