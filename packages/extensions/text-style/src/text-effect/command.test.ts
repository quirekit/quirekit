import { Editor } from "@quirekit/core";
import { Document } from "@quirekit/extension-document";
import { Paragraph } from "@quirekit/extension-paragraph";
import { Text } from "@quirekit/extension-text";
import { expect, it } from "vitest";
import { TextStyle } from "../text-style";
import { TextStyleKit } from "../text-style-kit";
import type { TextEffect } from "./types";

const outline = { width: 1, color: "#404040", opacity: 1 } as const, shadow = { color: "#000000", opacity: 0.4, blur: 4, distance: 3, direction: 45 };
const gradient = { type: "gradient", path: "circle", angle: 0, scaled: false, stops: [{ position: 0, color: "#FFFFFF", opacity: 1 }, { position: 1, color: "#DC2626", opacity: 1 }] } as const;

/** @param effects - Effect of each three-letter run. @returns Editor with all of the text selected. */
function open(...effects: (TextEffect | null)[]): Editor {
  const editor = new Editor({ extensions: [Document, Paragraph, Text, TextStyle, TextStyleKit], content: { type: "doc", content: [{ type: "paragraph", content:
    effects.map((textEffect, index) => ({ type: "text", text: String(index).repeat(3), marks: [{ type: "textStyle", attrs: { color: "#FF0000", textEffect } }] })) }] } });
  editor.commands.setTextSelection({ from: 1, to: 1 + effects.length * 3 });
  return editor;
}

/** @param editor - Edited document. @returns Color and effect of each run. */
function runs(editor: Editor): unknown[] {
  return (editor.getJSON().content?.[0]?.content ?? []).map(({ marks }) => [marks?.[0]?.attrs?.color, marks?.[0]?.attrs?.textEffect]);
}

it("changes one part of every run and leaves the others", () => {
  const editor = open({ outline }, { shadow });
  expect(editor.commands.changeTextEffect({ fill: gradient })).toBe(true);
  expect(runs(editor)).toEqual([["#FF0000", { fill: gradient, outline }], ["#FF0000", { fill: gradient, shadow }]]);
  editor.commands.changeTextEffect({ outline: null, shadow: null });
  expect(runs(editor)).toEqual([["#FF0000", { fill: gradient }]]);
  editor.destroy();
});

it("makes an opaque color the text color", () => {
  const editor = open({ fill: gradient, outline }, null);
  editor.commands.changeTextEffect({ fill: { type: "solid", color: "#16A34A", opacity: 1 } });
  expect(runs(editor)).toEqual([["#16A34A", { outline }], ["#16A34A", null]]);
  editor.commands.changeTextEffect({ fill: { type: "solid", color: "#16A34A", opacity: 0.5 } });
  expect(runs(editor)[1]).toEqual(["#16A34A", { fill: { type: "solid", color: "#16A34A", opacity: 0.5 } }]);
  editor.destroy();
});

it("refuses an empty or malformed change", () => {
  const editor = open(null), before = editor.getJSON();
  for (const change of [{}, { fill: { type: "wave" } }, { glow: null }]) expect(editor.commands.changeTextEffect(change as never)).toBe(false);
  expect(editor.getJSON()).toEqual(before);
  editor.destroy();
});
