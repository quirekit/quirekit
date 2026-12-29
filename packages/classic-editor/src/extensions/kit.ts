import { createClassicKit } from "./assembly/kit";
import { ClassicEditorFormatting } from "./formatting/extension";
import { ClassicEditorHorizontalRule } from "./horizontal-rule";
import { ClassicEditorSearch } from "./search";
import { ClassicEditorTextCase } from "./text-case";

/** Classic presentation contributions on top of the shared document assembly. */
export const ClassicEditorKit = /* @__PURE__ */ createClassicKit(
  ClassicEditorFormatting, ClassicEditorHorizontalRule, ClassicEditorSearch, ClassicEditorTextCase
);
