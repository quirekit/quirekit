import { createClassicFormatting } from "../assembly/formatting";
import { ClassicEditorBold } from "./bold";
import { ClassicEditorItalic } from "./italic";
import { ClassicEditorSubscript, ClassicEditorSuperscript } from "./script-position";
import { ClassicEditorStrike } from "./strike";
import { ClassicEditorUnderline } from "./underline";
import {
  ClassicEditorBackgroundColor,
  ClassicEditorColor,
  ClassicEditorFontFamily,
  ClassicEditorFontSize,
  ClassicEditorHighlight,
  ClassicEditorTextStyle
} from "../typography";

/** Adds the product contributions to the same formatting assembly used by an unmounted editor. */
export const ClassicEditorFormatting = /* @__PURE__ */ createClassicFormatting(ClassicEditorBold, ClassicEditorItalic, {
  highlight: ClassicEditorHighlight,
  underline: ClassicEditorUnderline,
  strike: ClassicEditorStrike,
  superscript: ClassicEditorSuperscript,
  subscript: ClassicEditorSubscript,
  textStyle: ClassicEditorTextStyle,
  fontFamily: ClassicEditorFontFamily,
  fontSize: ClassicEditorFontSize,
  color: ClassicEditorColor,
  backgroundColor: ClassicEditorBackgroundColor
});
