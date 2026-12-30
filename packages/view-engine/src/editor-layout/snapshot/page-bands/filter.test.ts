import { expect, it } from "vitest";
import { collectQuireProseMirrorContainerBlockInputs } from "../../prosemirror";
import { createQuireEditorLayoutProviderRegistry } from "../../providers/registry";
import { createEditor } from "@quirekit/core";
import { StarterKit } from "@quirekit/starter-kit";
import { storyBlockOptions } from "./source";

it("keeps a detached separator paragraph in a later section without disabling body filtering", () => {
  const editor = createEditor({ extensions: [StarterKit], content: { type: "doc", content: [{ type: "paragraph" }] } });
  try {
    const source = { node: editor.state.doc, path: [], contentStart: 0 };
    const options = { snapshotVersion: 1, lineBreakMode: "word" as const,
      layoutProviderRegistry: createQuireEditorLayoutProviderRegistry(editor.extensionManager), state: editor.state, width: 200, font: "16px sans-serif", lineHeight: 24,
      textBaselineOffset: 18, textMeasurer: { measureText: () => ({ width: 8 }) },
      includeTopLevelBlock: () => false };
    expect(collectQuireProseMirrorContainerBlockInputs(source, options)).toHaveLength(0);
    expect(collectQuireProseMirrorContainerBlockInputs(source, storyBlockOptions(options))).toHaveLength(1);
    expect(collectQuireProseMirrorContainerBlockInputs(source, options)).toHaveLength(0);
  } finally { editor.destroy(); }
});
