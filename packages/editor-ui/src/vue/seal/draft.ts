import { findSealPreset, sealPresets } from "@quirekit/seal";
import type { EditorSealDraft } from "./types";

/**
 * Starts a draft from a preset, keeping the holder's name and the seal code of an earlier draft.
 * @param preset - Preset identity; the first preset when unknown. @param previous - Draft being replaced.
 * @returns The new draft.
 */
export function createEditorSealDraft(preset: string, previous?: EditorSealDraft): EditorSealDraft {
  const found = findSealPreset(preset) ?? sealPresets[0]!, name = previous?.design.name.text ?? "示例科技有限公司";
  const design = found.design(name), code = previous?.design.code;
  return { preset: found.id, design: code && design.shape !== "square" ? { ...design, code } : design };
}
