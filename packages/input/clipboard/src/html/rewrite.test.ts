// @vitest-environment happy-dom
import { createEditor, Extension, type QuireEditorProps } from "@quirekit/core";
import { Plugin } from "@quirekit/pm";
import { StarterKit } from "@quirekit/starter-kit";
import { describe, expect, it } from "vitest";
import { serializeQuireClipboardSlice, stripQuireEmbeddedClipboardPayload } from "../index";

describe("copied HTML owners", () => {
  it("hand every owner the serialized DOM of each node in document order", () => {
    const seen: string[][] = [];
    /** @param tag - Marker added by this owner. @returns Extension rewriting copied HTML. */
    const owner = (tag: string) => Extension.create({ name: `owner-${tag}`, addProseMirrorPlugins() {
      const props: QuireEditorProps = { quireClipboardHtml: context => {
        seen.push(context.nodes.map(({ node, dom }) => `${node.type.name}:${(dom as Element).tagName}`));
        for (const { dom } of context.nodes) if ((dom as Element).tagName === "P") (dom as Element).setAttribute(`data-${tag}`, "");
      } };
      return [new Plugin({ props })];
    } });
    const editor = createEditor({ extensions: [StarterKit, owner("a"), owner("b")],
      content: "<blockquote><p>One</p></blockquote><p>Two</p>" });
    const copied = serializeQuireClipboardSlice({ editor, slice: editor.state.doc.slice(0, editor.state.doc.content.size) });
    expect(seen).toEqual([["blockquote:BLOCKQUOTE", "paragraph:P", "paragraph:P"], ["blockquote:BLOCKQUOTE", "paragraph:P", "paragraph:P"]]);
    expect(stripQuireEmbeddedClipboardPayload(copied.html)).toBe('<blockquote><p data-a="" data-b="">One</p></blockquote><p data-a="" data-b="">Two</p>');
    editor.destroy();
  });
});
