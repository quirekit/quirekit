/** One explicit insertion request; object identity distinguishes repeated requests. */
export interface MindEditorDetailRequest {
  /** Topic that received the activation; a later selection must not repeat it. */
  readonly topicId: string;
  /** Property that should receive focus or open its file chooser. */
  readonly field: "image" | "link" | "note" | "labels" | "kind" | "ref" | "props";
  /** UTF-16 range to select in a text field, such as a search match in the note. */
  readonly range?: { readonly start: number; readonly end: number };
  /** False keeps focus where it is, such as in the find bar; the range is still selected. */
  readonly focus?: boolean;
}

/** The one lazily mounted panel. Explicit field requests share the same document form. */
export interface MindPanelTarget {
  /** Active content, independent of the way it was opened. */
  readonly name: "files" | "format" | "details" | "markers" | "annotations";
  /** Focus or file intent for the current topic. */
  readonly request?: MindEditorDetailRequest;
}
