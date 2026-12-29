import type { classicMountedFontOptions, classicTextFields, createClassicTextPanel } from "@quirekit/classic-editor/shared";
import type { QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import type { ClassicTextSettingsProps } from "../types";

/** Materialized inspector lifetime, shared by each mounted field. */
export interface TextSection {
  /** Localized command owner. */ controller: ReturnType<typeof createClassicTextPanel>;
  /** Current selection, invalidated only when its formatting could have changed. */ current: ReturnType<TextSection["controller"]["snapshot"]>;
  /** Projected choices and indicators. */ fields: ReturnType<typeof classicTextFields>;
  /** Active editor language. */ locale: "en"|"zh-CN";
}

/** Script-aware editor field with an optional toolbar as its popup owner. */
export interface FontProps extends Pick<ClassicTextSettingsProps,"fontFamilies"|"mountedFamilies"> {
  /** Selection owner. */ editor: ClassicTextSettingsProps["context"]["editor"];
  /** Product language. */ locale: TextSection["locale"];
  /** Active script slot. */ target: Parameters<typeof classicMountedFontOptions>[1];
  /** Label of this control. */ label: string;
  /** Current effective family. Null when mixed. */ family: string | null;
  /** Editing is blocked. */ disabled: boolean;
  /** Optional owner of compact field sizing and focus. */ scope?: QuireKitToolbarRendererScope;
}

/** Active mounted font loader, kept across view and tab changes. */
export interface FontHost {
  /** Mounted editor owning this catalog. */ editor: FontProps["editor"];
  /** Local diagnostics and remote library owned by this document. */ runtime: import("@quirekit/classic-editor/shared").ClassicEditorDocumentFontReadiness;
  /** Catches asynchronous provider errors outside modal tasks. */ onError?: ((reason:unknown) => void) | undefined;
}
