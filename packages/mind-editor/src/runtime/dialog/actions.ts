import type { EditorGraphPreview } from "@quirekit/editor-ui/controls";
import { prepareMindMapSave, type MindMapEmbed } from "@quirekit/mind-map";
import type { MindMapEditor } from "@quirekit/mind-map-simple";
import type { MindEditorTranslate } from "../../locale/types";
import { storeMindMapPreview } from "../upload";
import type { MindMapPreviewUpload } from "./types";

/** @param editor - Editor about to lock its graph for publication.
 * @returns Reopen the selected topic or annotation that a read-only transition clears. */
function preserveSelection(editor: MindMapEditor) {
  const {selectedAnnotation,selectedCount,selectedId} = editor.getState();
  const ids = selectedCount > 1 ? editor.getSelectedTopicIds() : [];
  return () => {
    const current = editor.getState();
    if (selectedAnnotation) {
      if (current.selectedAnnotation?.id !== selectedAnnotation.id) editor.selectAnnotation(selectedAnnotation.id);
    } else if (ids.length) editor.selectTopics?.(ids,false);
    else if (selectedCount === 1 && selectedId && current.selectedId !== selectedId) editor.select(selectedId,false);
  };
}

/**
 * @param t - Dialog-local messages.
 * @param upload - Optional storage for the PNG preview.
 * @returns Localized revision checks and the mind map's source and preview binding.
 */
export function mindDialogActions(t: MindEditorTranslate, upload?: MindMapPreviewUpload) {
  return {
    text: {title:t("editMap"),save:t("saveMap"),cancel:t("cancel"),saving:t("saving"),
      composing:t("saveComposition"),conflict:t("saveConflict"),readonly:t("saveReadOnly"),missing:t("saveMissing")},
    preserveSelection,
    /** @param original - Host revision. @param raster - Matching source and preview. @param signal - Task lifetime.
     * @returns Next revision, validated before host submission. */
    prepare(original: MindMapEmbed, raster: EditorGraphPreview, signal: AbortSignal) {
      return storeMindMapPreview(prepareMindMapSave(original,raster),upload,signal);
    }
  };
}
