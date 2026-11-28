import { getBuiltinClassicEditorText } from "@classic/localization";
import type { ClassicEditorContribution } from "@classic/types";

const copy = getBuiltinClassicEditorText;

/** Built-in document import/export menu contributions. */
export const builtinClassicEditorMenuContributions: readonly ClassicEditorContribution[] =
  Object.freeze([
    {
      kind: "document-service",
      id: "document.import.package",
      menuId: "import",
      menuLabel: copy("importDocument"),
      menuIcon: "upload",
      label: copy("quireKitDocumentPackage"),
      service: "package",
      operation: "import",
      order: 85
    },
    {
      kind: "document-service",
      id: "document.export.package",
      menuId: "export",
      menuLabel: copy("exportDocument"),
      menuIcon: "download",
      label: copy("quireKitDocumentPackage"),
      service: "package",
      operation: "export",
      order: 185
    },
    {
      kind: "document-service",
      id: "document.import.json",
      menuId: "import",
      menuLabel: copy("importDocument"),
      menuIcon: "upload",
      label: copy("quireKitJson"),
      service: "json",
      operation: "import",
      order: 90
    },
    {
      kind: "document-service",
      id: "document.export.json",
      menuId: "export",
      menuLabel: copy("exportDocument"),
      menuIcon: "download",
      label: copy("quireKitJson"),
      service: "json",
      operation: "export",
      order: 190
    }
  ]);
