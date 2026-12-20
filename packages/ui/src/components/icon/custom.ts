import { documentIconSvg } from "./custom/document";
import { formattingIconSvg } from "./custom/formatting";
import { tableIconSvg } from "./custom/table";
import { indicatorIconSvg } from "./custom/indicators";
import { insertIconSvg } from "./custom/insert";
import { mindMapIconSvg } from "./custom/mind-map";

/** Editor semantics without an exact standard glyph, plus compact stepper indicators. */
export const quireKitEditorCustomIconSvg = Object.freeze({
  ...documentIconSvg,
  ...formattingIconSvg,
  ...tableIconSvg,
  ...indicatorIconSvg,
  ...insertIconSvg,
  ...mindMapIconSvg
});
