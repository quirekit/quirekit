import { getBuiltinClassicEditorText } from "@classic/localization";
import type { ClassicEditorDocumentServiceMenuContribution } from "@classic/types";

const copy = getBuiltinClassicEditorText;

/** Built-in document import/export menu contributions. */
export const builtinClassicEditorMenuContributions: readonly ClassicEditorDocumentServiceMenuContribution[] =
  Object.freeze([
    {
      kind: "document-service",
      id: "document.import.package",
      menuId: "import",
      menuLabel: copy("importDocument"),
      menuIcon: "fileInput",
      label: copy("importPackage"),
      fileKind: "archive", suffix: ".qdoc",
      service: "package",
      operation: "import",
      order: 85
    },
    {
      kind: "document-service",
      id: "document.export.package",
      menuId: "export",
      menuLabel: copy("exportDocument"),
      menuIcon: "fileOutput",
      label: copy("quireKitDocumentPackage"),
      description: copy("packageIncludesResources"),
      fileKind: "archive", suffix: ".qdoc",
      service: "package",
      operation: "export",
      order: 185
    },
    {
      kind: "document-service",
      id: "document.import.json",
      menuId: "import",
      menuLabel: copy("importDocument"),
      menuIcon: "fileInput",
      label: copy("importJson"),
      fileKind: "code", suffix: ".json",
      service: "json",
      operation: "import",
      order: 90
    },
    {
      kind: "document-service",
      id: "document.export.json",
      menuId: "export",
      menuLabel: copy("exportDocument"),
      menuIcon: "fileOutput",
      label: copy("quireKitJson"),
      fileKind: "code", suffix: ".json",
      service: "json",
      operation: "export",
      order: 190
    }
  ]);
