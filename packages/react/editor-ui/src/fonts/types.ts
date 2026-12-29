import type { EditorFontProvider, EditorFontRecord } from "@quirekit/editor-ui/controls";

/** Host-provided source metadata in the supported UI languages. */
export type EditorFontLabel = string | { en: string; "zh-CN": string };

/** Configuration owned by a single registered catalog. */
export interface EditorFontSourceField {
  /** Provider-local settings key. */ readonly key: string;
  /** Visible description. */ readonly label: EditorFontLabel;
  /** Text when no value is present. */ readonly placeholder?: EditorFontLabel | undefined;
  /** Setting required for provider search. */ readonly required?: boolean | undefined;
  /** Mask private settings. */ readonly secret?: boolean | undefined;
}

/** Font source metadata only. The host retains ownership of searches and settings. */
export interface EditorFontSource {
  /** Custom sources can be disconnected by the current host. */ readonly kind?: "built-in" | "custom" | undefined;
  /** Unique provider id. */ readonly id: string;
  /** Localized provider name. */ readonly label: EditorFontLabel;
  /** Endpoint of a user-connected catalog. */ readonly descriptorUrl?: string | undefined;
  /** Source connection instructions. */ readonly description?: EditorFontLabel | undefined;
  /** Settings admitted by this provider. */ readonly settingFields?: readonly EditorFontSourceField[];
}

/** Family supplied by an editor's font catalog. */
export interface EditorFontFamily extends EditorFontRecord {
  /** Download policy disclosure. */ readonly license?: { readonly name: string; readonly url?: string | undefined } | undefined;
}

/** Source metadata validated by the active editor. The same opaque record is passed to enable. */
export interface EditorFontSourceMetadata {
  /** Display name and optional translations. */ readonly descriptor: { readonly name: { readonly default: string; readonly translations?: Readonly<Record<string, string>> | undefined } };
}

/** Validated font stylesheet. */
export interface EditorFontStylesheetMetadata {
  /** Validated display label. */ readonly name: string;
}
/** Font resources remain owned by the host, including license and cache policy. */
export interface EditorFontLibrary<F extends EditorFontFamily> extends EditorFontProvider<F> {
  /** Host-provided families already loaded locally. */ readonly mountedFamilies?: readonly { family: string }[];
  /** Search providers. */ readonly sources: readonly EditorFontSource[];
  /** Visible families. */ readonly families: readonly F[];
  /** Locally imported web fonts. */ readonly importedFamilies: readonly F[];
  /** Recently applied names. */ readonly recentFamilies: readonly string[];
  /** @param listener - Catalog invalidation. @returns Release for this consumer. */
  subscribe(listener: () => void): () => void;
  /** @param url - Source descriptor. @returns Validated metadata. */
  inspectCustomSource?(url: string): Promise<EditorFontSourceMetadata>;
  /** @param record - Host-returned descriptor. */
  enableCustomSource?(record: EditorFontSourceMetadata): void;
  /** @param url - Stylesheet endpoint. @param name - Optional title. @returns Validated metadata. */
  inspectStylesheetSource?(url: string, name?: string): Promise<EditorFontStylesheetMetadata>;
  /** @param record - Host-returned stylesheet. */
  enableStylesheetSource?(record: EditorFontStylesheetMetadata): void;
  /** @param id - Exact provider to disconnect without removing imported families. */
  removeCustomSource?(id: string): void;
  /** @param id - Registered source. @returns A private copy of its settings. */
  getSourceSettings?(id: string): Readonly<Record<string, string>>;
  /** @param id - Registered source. @param settings - User-supplied connection settings. */
  configureSource?(id: string, settings: Readonly<Record<string, string>>): void;
  /** @param family - Load preview faces only. */
  previewFamily(family: F): Promise<void>;
  /** @param family - Persisted family. @param download - Whether to cache for offline use. */
  importFamily(family: F, download?: boolean): Promise<void>;
  /** @param family - Exact imported family. */
  removeFamily(family: F): Promise<void>;
  /** @param name - Applied family. */
  rememberRecentFamily(name: string): void;
}

/** Host binding for the searchable font library. */
export interface EditorFontHubProps<F extends EditorFontFamily> {
  /** Catalog authority. */ library: EditorFontLibrary<F>;
  /** Lifetime of draft filters. */ open: boolean;
  /** Override provider language. */ locale?: string;
  /** Optional overlay destination. */ themeRoot?: HTMLElement;
  /** Close request. */ onOpenChange: (open: boolean) => void;
  /** Host-defined language filters and their corresponding provider subset tokens. */
  scripts?: readonly { value: string; label: string; subsets: readonly string[] }[];
  /** Host-authorized script sample, escaped CSS family and optional localized script labels. */
  describeFamily?: (family: F) => { sample: string; cssFamily: string; scripts: readonly string[] };
  /** Apply to the current document. */ onSelect?: (family: F) => void;
}
