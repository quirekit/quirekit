import type { QuireEditorContent, QuireJSONContent } from "@quirekit/core";
import { defineClassicEditorPlugin } from "../../plugin";
import { builtinClassicEditorContributions } from "./contributions";
import { classicEditorDocumentPackageService } from "./package-service";

/** Built-in product plugin shared by the default preset. */
export const classicEditorBuiltinPlugin = defineClassicEditorPlugin({
  id: "classic.builtin",
  audience: "user",
  contributions: builtinClassicEditorContributions,
  services: [
    {
      id: "json",
      label: { "zh-CN": "QuireKit JSON", en: "QuireKit JSON" },
      format: {
        id: "json",
        extensions: [".json"],
        mimeTypes: ["application/json"]
      },
      import: async (context, input) => {
        const text = typeof input.data === "string"
          ? input.data
          : new TextDecoder().decode(input.data);
        const content = JSON.parse(text) as QuireEditorContent;
        if (isDocumentJson(content)) await context.prepareDocument?.(content);
        context.commit(() => context.editor.commands.replaceDocument(content, { errorOnInvalidContent: true }));
      },
      export(context) {
        return {
          data: JSON.stringify(context.editor.getJSON(), null, 2),
          fileName: "document.quirekit.json",
          mimeType: "application/json"
        };
      }
    },
    classicEditorDocumentPackageService
  ]
});

/** @param content - Parsed editor content. @returns Whether it is a canonical JSON document node. */
function isDocumentJson(content: QuireEditorContent): content is QuireJSONContent {
  return typeof content === "object" && content !== null && !Array.isArray(content) && "type" in content;
}
