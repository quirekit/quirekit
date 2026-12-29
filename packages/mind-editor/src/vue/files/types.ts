import type { MindMapEditor, MindMapEditorState } from "@quirekit/mind-map-simple";
import type { MindMapTemplateId } from "@quirekit/mind-map";
import type { QuireKitTheme } from "@quirekit/ui";
import type { MindEditorGalleryEntry, MindEditorPreviewRenderer } from "../../ui/files/types";

/** Explicit file/template consumer, mounted only on demand. */
export interface MindEditorFilesProps {
  /** Owned editor lifetime. */ readonly editor: MindMapEditor;
  /** Current permission and input state. */ readonly state: MindMapEditorState;
  /** Same semantic theme used by the active editor. */ readonly theme: QuireKitTheme;
  /** File the user picked to import; absent opens the template gallery. */ readonly importFile?: File | null;
}

/** Searchable gallery, independent of source application and file reading. */
export interface MindEditorGalleryProps {
  /** Stable original templates. */ readonly templates: readonly MindEditorGalleryEntry[];
  /** Shared snapshot queue. */ readonly renderer: MindEditorPreviewRenderer;
  /** Active host theme. */ readonly theme: QuireKitTheme;
  /** Current reviewed template. */ readonly selected: MindMapTemplateId | null;
  /** Permission/input gate. */ readonly disabled: boolean;
}
