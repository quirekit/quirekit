/** Immutable template list identity shared by export and document providers. */
export interface EditorTemplateEntry {
  /** Provider-local key. */ readonly id: string;
  /** Exact published revision. */ readonly revision: string;
  /** Localized title. */ readonly name: string;
  /** Short description. */ readonly description: string;
  /** May be absent for a provider with no preview images. */ readonly previewUrl?: string;
  /** Missing only when every listed item may be read. */ readonly availability?: string;
}

/** A catalog does not decide which authorized revision to use. */
export interface EditorTemplateGalleryProps<Entry extends EditorTemplateEntry> {
  /** Metadata only. */ provider: { list: (signal: AbortSignal) => Promise<readonly Entry[]> };
  /** Localized heading. */ label: string;
  /** Localized interface. */ locale?: string;
  /** Resolve an exact revision and apply only if the selection is still current. */
  onSelect: (entry: Entry, signal: AbortSignal) => unknown;
}
