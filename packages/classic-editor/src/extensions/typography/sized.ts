import { FontSize } from "@quirekit/extension-text-style";
import { resolveClassicInheritedFontSize } from "./effective-format/font-size";

/** FontSize whose grow and shrink start from the size the text is shown at. */
export const ClassicFontSize = /* @__PURE__ */ FontSize.configure({ resolveInheritedFontSize: resolveClassicInheritedFontSize });
