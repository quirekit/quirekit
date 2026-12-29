import { createEditor } from "@quirekit/core";
import { expect, it } from "vitest";
import { ClassicEditorKit } from "../../../kit";
import { createClassicTextPanel } from "../session";
import { readDocumentThemeAccents } from "./theme";
import { writeWordArtFill, writeWordArtOutline } from "./word-art";

const outline = { width: 1.5, color: "#1F4E79", opacity: 1, dash: "sysDash" } as const;
const corner = { left: 0, top: 0, right: 1, bottom: 1 };
const fill = { type: "gradient", path: "rect", angle: 0, scaled: false, focus: corner, stops: [{ position: 0, color: "#FFFFFF", opacity: 1 }, { position: 1, color: "#DC2626", opacity: 0.5 }] } as const;

it("shows each part the selection shares and changes one without the others", () => {
  const run = (text: string, attrs: Record<string, unknown>) => ({ type: "text", text, marks: [{ type: "textStyle", attrs }] });
  const editor = createEditor({ extensions: [ClassicEditorKit], content: { type: "doc", content: [{ type: "paragraph", content: [
    run("AB", { color: "#16a34a", textEffect: { outline } }), run("CD", { color: "#16A34A", textEffect: { fill, outline } })] }] } });
  const panel = createClassicTextPanel(editor, () => "zh-CN");
  editor.commands.setTextSelection({ from: 1, to: 3 });
  expect(panel.snapshot().wordArt).toEqual({ fill: { kind: "solid", color: "#16A34A", opacity: 1 }, outline, shadow: null });
  editor.commands.setTextSelection({ from: 1, to: 5 });
  expect(panel.snapshot().wordArt).toEqual({ fill: undefined, outline, shadow: null });
  panel.changeWordArt({ outline: null });
  editor.commands.setTextSelection({ from: 3, to: 5 });
  const shown = panel.snapshot().wordArt;
  expect(shown.outline).toBeNull();
  expect(shown.fill).toMatchObject({ kind: "gradient", gradient: { type: "rect", focus: corner } });
  // What the panel shows goes back into the document unchanged.
  expect(writeWordArtFill(shown.fill!)).toEqual(fill);
  expect(writeWordArtOutline(outline)).toEqual(outline);
  editor.destroy();
});

it("reads the accents of the document's theme", () => {
  expect(readDocumentThemeAccents({})[0]).toBe("#2563EB");
});
