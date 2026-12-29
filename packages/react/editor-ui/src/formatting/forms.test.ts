import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {expect,it} from "vitest";
import {EditorUIDocumentProperties} from "./forms";

it("retains the shared property form, metadata descriptions, locked notice and editable field sizes", () => {
  const html = renderToStaticMarkup(createElement(EditorUIDocumentProperties,{
    className:"ofd-properties", fields:[{name:"title",label:"标题"},{name:"abstract",label:"说明",rows:4}],
    draft:{title:"Notes",abstract:"Guide"},hint:"Metadata",notice:"Read only",note:"Existing filename",
    readOnly:true,canReset:false,canApply:false,applyLabel:"Apply",resetLabel:"Reset",
    onChange:() => {},onApply:() => {},onReset:() => {}
  }));
  expect(html).toContain('class="qk-editor-properties ofd-properties"');
  expect(html).toContain('class="qk-editor-properties__notice">Read only</p>');
  expect(html.match(/class="qk-layout-note"/g)).toHaveLength(2);
  expect(html).toMatch(/<textarea[^>]*rows="4"[^>]*>Guide<\/textarea>/);
  expect(html).toContain("qk-textarea__field--resize-vertical");
  expect(html.match(/<button[^>]*disabled/g)).toHaveLength(2);
});
