import { EditorState, NodeSelection, Schema, TextSelection } from "@quirekit/pm";
import type { QuireHitTestResult } from "@quirekit/view-engine";
import { describe, expect, it } from "vitest";
import type { QuireMountedEditorView } from "../types";
import { dispatchMountedSelectedNodeDoubleClick } from "./props";

const schema = new Schema({
  nodes: {
    doc: { content: "paragraph+" },
    paragraph: { content: "inline*", group: "block" },
    text: { group: "inline" },
    picture: { inline: true, group: "inline", atom: true }
  }
});
const doc = schema.node("doc", null, [schema.node("paragraph", null, [schema.text("ab"), schema.node("picture"), schema.text("cd")])]);
const picture = 3;

/**
 * @param selection - Selection held by the view.
 * @param calls - Receives the double-click props each call reaches.
 * @returns Mounted view whose only plugin accepts double clicks on the picture.
 */
function viewWith(selection: "picture" | "text", calls: string[]): QuireMountedEditorView {
  const state = EditorState.create({ doc, selection: selection === "picture" ? NodeSelection.create(doc, picture) : TextSelection.create(doc, 1) });
  const props: Record<string, (...args: readonly unknown[]) => boolean> = {
    handleDoubleClickOn: (...args) => { calls.push(`on:${String(args[3])}`); return (args[2] as { readonly type: { readonly name: string } }).type.name === "picture"; },
    handleDoubleClick: (...args) => { calls.push(`at:${String(args[1])}`); return false; }
  };
  return { state, someProp: (name: string, run: (handler: unknown) => unknown) => props[name] ? run(props[name]) : undefined } as unknown as QuireMountedEditorView;
}

/** @param pos - Hit position. @param inside - Hit node start. @returns Position hit. */
const hit = (pos: number, inside: number) => ({ kind: "position", position: { pos }, inside }) as unknown as QuireHitTestResult;
const event = {} as PointerEvent;

describe("double click on the selected node", () => {
  it("reaches the double-click props before the retained target", () => {
    const calls: string[] = [];
    expect(dispatchMountedSelectedNodeDoubleClick(viewWith("picture", calls), hit(picture, picture), event, 2)).toBe(true);
    expect(calls).toEqual([`on:${picture}`]);
  });

  it("leaves single presses, other nodes and unselected objects to the retained target", () => {
    const calls: string[] = [];
    expect(dispatchMountedSelectedNodeDoubleClick(viewWith("picture", calls), hit(picture, picture), event, 1)).toBe(false);
    expect(dispatchMountedSelectedNodeDoubleClick(viewWith("picture", calls), hit(6, -1), event, 2)).toBe(false);
    expect(dispatchMountedSelectedNodeDoubleClick(viewWith("text", calls), hit(picture, picture), event, 2)).toBe(false);
    expect(calls).toEqual([]);
  });
});
