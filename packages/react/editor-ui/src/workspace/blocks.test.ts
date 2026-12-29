import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { EditorUIBlockDragPreview } from "./blocks";

it("keeps the grip, accessible summary and count beside the live rejection", () => {
  const html = renderToStaticMarkup(createElement(EditorUIBlockDragPreview, {
    state: { x:140, y:220, text:"", count:2, refusal:"cross-scope" }, fallback:"Block", english:true
  }));
  expect(html).toContain("<svg");
  expect(html).toContain('class="qk-block-ghost__text qk-layout-truncate">Block</span>');
  expect(html).toContain('class="qk-block-ghost__count">2</span>');
  expect(html).toContain('role="status">Blocks move only within their own cell, text box or header');
  expect(html).toContain("position:fixed;left:140px;top:220px");
  expect(html).not.toContain("data-block-drop-line");
});
