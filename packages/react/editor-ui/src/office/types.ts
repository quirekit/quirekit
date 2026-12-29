import type { QuireKitMenuEntry } from "@quirekit/ui-react";

/** A decoded source. Its native backing file belongs only to that source. */
export interface OfficeFileSource<Source, Backing = undefined> {
  /** Source passed to the native mount. */ document: Source;
  /** Suggested name after a format conversion. */ title?: string;
  /** Original package, when round-tripping needs more than the editing model. */ backing?: Backing;
}

/** Fresh product source with its native download name. */
export type OfficeNewFile<Source, Backing> = OfficeFileSource<Source, Backing> & { title: string };

/** Product codecs for a standalone editor. */
export interface OfficeFileCodec<Source, Backing> {
  /** Distinct storage, authorization or change ownership disables local replacement. */ hosted?: boolean;
  /** Additional file formats supported by the native decoder. */ accept?: string;
  /** @param file - User-selected file. @param signal - Aborted with the current open operation.
   * @returns Decoded source or null if the user cancelled an import step. */
  open: (file: File, signal: AbortSignal) => Promise<OfficeFileSource<Source, Backing> | null>;
  /** @param en - Product language. @returns A new source with a suggested filename. */
  create?: (en: boolean) => OfficeNewFile<Source, Backing> | Promise<OfficeNewFile<Source, Backing>>;
}

/** A product-specific import entry sharing the normal file replacement path. */
export interface OfficeFileImport {
  /** File extensions for this entry. */ accept:string;
  /** Native picker that can preserve a granted file handle. */ pick?: () => Promise<File | undefined>;
}

/** Shared commands available to the current file menu. */
export interface OfficeFileControls {
  /** The embedding platform owns document identity, opening, and saving. Its import callback handles confirmation. */
  embedded?: boolean | undefined;
  /** @param locale - A new language chosen through the file menu. */
  onLocaleChange?: ((locale:"zh-CN" | "en")=>void) | undefined;
  /** Optional platform picker yielding a file for the same confirmation and decoding path. */
  pick?: () => Promise<File | undefined>;
  /** Product-specific imports keyed by menu command. */ imports?: Readonly<Record<string,OfficeFileImport>>;
  /** @returns False if the current draft could not be committed before opening the menu. */
  beforeMenu?: () => boolean;
  /** In-progress storage updates the document mark. */ saving?: boolean;
  /** Native file picker filter. */ accept?: string;
  /** Replace the document only after decoding succeeded. */ open?: (file: File, signal: AbortSignal) => Promise<void>;
  /** Inspect in place before the product requests replacement confirmation.
   * @param file - Native input result. @param command - File menu entry selected for this pick. */
  inspect?: (file: File, command: string) => void;
  /** Open a product-authored blank document. */ create?: (en: boolean, signal: AbortSignal) => void | Promise<void>;
  /** Rename the local download, preserving the format. */ rename?: (name: string) => void;
  /** Saving writes back to a host. */ writable?: boolean;
  /** Hold file commands while a revision is being validated. */ busy?: boolean;
  /** Unsaved changes to the current document. */ modified?: boolean;
  /** @returns Whether replacement would discard pending input outside the document history. */
  hasDraft?: () => boolean;
  /** Product-projected file actions in display order, including original-file restrictions. */
  quickFiles?: readonly {
    /** File command. */ action: "open" | "save";
    /** Accessible action name. */ label: string;
    /** Tooltip naming the file type. */ hint: string;
    /** Icon selected by the file owner. */ icon: "folderOpen" | "save" | "download";
    /** Unavailable in the current document or connection state. */ disabled: boolean;
    /** Pending file operation. */ busy: boolean;
  }[];
  /** Complete product menu when ordering depends on workbook capabilities and permissions. */ menu?: readonly QuireKitMenuEntry[];
  /** Extra product export or print commands. */ items?: readonly QuireKitMenuEntry[];
}
