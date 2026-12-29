import { createEditor } from "@quirekit/core";
import { TextStyle } from "@quirekit/extension-text-style";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { ClassicFontSize } from "./sized";

describe("Classic grow and shrink font", () => {
  it("steps from the size the heading is shown at", () => {
    for (const [command, expected] of [["increaseFontSize", "26pt"], ["decreaseFontSize", "22pt"]] as const) {
      const editor = createEditor({
        extensions: [StarterKit.configure({ undoRedo: false }), TextStyle, ClassicFontSize],
        content: { type: "doc", content: [{ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "标题" }] }] }
      });
      try {
        editor.commands.setTextSelection({ from: 1, to: 3 });
        expect(editor.commands[command]()).toBe(true);
        const mark = editor.state.doc.firstChild!.firstChild!.marks.find(mark => mark.type.name === "textStyle");
        expect(mark?.attrs.fontSize).toBe(expected);
      } finally { editor.destroy(); }
    }
  });
});
