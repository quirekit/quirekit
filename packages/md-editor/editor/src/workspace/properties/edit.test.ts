import { describe, expect, it, vi } from "vitest";
import { readDocumentProperties, type DocumentPropertiesProps } from "@quirekit/msfe-markdown-extras";
import { mdPropertyDraft, saveMdProperty } from "./edit";
import { mdPropertyRow, mdPropertyValue } from "./presentation";

/** @returns A mixed metadata header and an operation log accepting only the captured revision. */
function fixture() {
  const data = readDocumentProperties("---\ncount: 12\ntags: [a, b, c, d, e]\ncomplex:\n  draft: false\n---")!;
  const change = vi.fn<DocumentPropertiesProps["change"]>(() => ({ ok: true }));
  const view: DocumentPropertiesProps = {
    data, change, readOnly: false, locale: "en", collapsed: false, setCollapsed: () => ({ ok: true }), editSource() {},
  };
  return { view, change, count:data.entries[0]!, tags:data.entries[1]!, complex:data.entries[2]! };
}

describe("shared document properties", () => {
  it("keeps numeric values typed and refuses obsolete fields against the original revision", () => {
    const { view, count, change } = fixture();
    const draft = mdPropertyDraft(view, count);
    expect(saveMdProperty(draft)).toBe("");
    expect(saveMdProperty({ ...draft, text: "invalid" })).toBe("Enter a valid value.");
    expect(change).not.toHaveBeenCalled();
    change.mockReturnValueOnce({ ok: false, reason: "stale-target" });
    expect(saveMdProperty({ ...draft, text: "13" })).toContain("document changed");
    expect(change).toHaveBeenCalledWith({ type:"set", key:"count", value:13 });
  });

  it("bounds collapsed lists and routes complex or locked values to source", () => {
    const { view, tags, complex } = fixture();
    expect(mdPropertyValue(tags, false, true)).toMatchObject({items:["a","b","c","d"], more:1});
    expect(mdPropertyValue(tags, true, true)).toMatchObject({items:["a","b","c","d","e"], more:0});
    expect(mdPropertyRow(view, complex)).toMatchObject({editable:false, simple:false});
    expect(mdPropertyRow({ ...view, readOnly:true }, tags)).toMatchObject({editable:false, simple:true});
  });
});
