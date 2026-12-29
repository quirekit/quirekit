import type { Editor } from "@quirekit/core-react";
import type { QuireJSONContent, RichContentRequest } from "@quirekit/block-editor/controls";

/** All authoring forms keep the captured target until a successful commit or cancellation. */
export interface ContentForm {
  /** Active session. */
  editor: Editor;
  /** Source identity and block kind. */
  request: RichContentRequest;
  /** Source validation feedback. */
  failure: string;
  /** Attempt one source-bound edit. */
  save: (content: readonly QuireJSONContent[]) => void;
  /** Dismiss the form. */
  close: () => void;
}
