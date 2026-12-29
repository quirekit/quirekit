import { QuireToolbar } from "@quirekit/ui-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { EditorUIColorSplitButton } from "./color";

it("keeps the repeat action's mixed state separate from the palette trigger", () => {
  const html=renderToStaticMarkup(createElement(QuireToolbar,{label:"Format"},createElement(EditorUIColorSplitButton,{
    label:"Select fill",actionLabel:"Fill",icon:"fillColor",color:"#FFF2B2",pressed:"mixed",
    actionTooltip:"The selection contains several colors.",onAction:()=>{},onCommit:()=>{}
  })));
  const buttons=html.match(/<button[^>]*>/gu)??[];
  expect(buttons.find(item=>item.includes('aria-label="Fill"'))).toContain('aria-pressed="mixed"');
  expect(buttons.find(item=>item.includes('aria-label="Select fill"'))).not.toContain("aria-pressed");
});
