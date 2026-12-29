import { defineClassicEditorPlugin } from "../../plugin";
import { builtinClassicEditorContributions } from "./contributions";
import { classicEditorJsonService } from "./json-service";
import { classicEditorDocumentPackageService } from "./package-service";

/** Built-in product plugin shared by the default preset. */
export const classicEditorBuiltinPlugin = defineClassicEditorPlugin({
  id: "classic.builtin",
  audience: "user",
  contributions: builtinClassicEditorContributions,
  services: [classicEditorJsonService, classicEditorDocumentPackageService]
});
