import type {
  QuireClipboardCarriedContent,
  QuireClipboardResource,
  QuireClipboardResourcePasteContribution,
  QuireEditor,
  QuireMountedEditorView
} from "@quirekit/core";
import type { Selection, Slice } from "@quirekit/pm";

/** Minimal plain-text clipboard data adapter used by editor input handling. */
export interface QuireClipboardData {
  /** MIME types currently available on the clipboard adapter. */
  readonly types?: readonly string[];
  /**
   * Reads clipboard data for a MIME type.
   *
   * @param type - MIME type to read.
   * @returns Clipboard value for the requested type.
   */
  readonly getData: (type: string) => string;
  /**
   * Writes clipboard data for a MIME type.
   *
   * @param type - MIME type to write.
   * @param value - Clipboard value to store.
   */
  readonly setData: (type: string, value: string) => void;
}

/** Serialized QuireKit slice payload stored on the private clipboard MIME. */
export interface QuireInternalClipboardPayload {
  /** Payload discriminator used to reject unrelated custom clipboard data. */
  readonly type: "quirekit/slice";
  /** Payload version used for future migration gates. */
  readonly version: 1;
  /** Schema family marker used to reject incompatible editor protocols. */
  readonly schema: "quirekit";
  /** ProseMirror slice JSON produced by Slice.toJSON(). */
  readonly slice: unknown;
  /** Optional ordered extension-owned resources referenced by the slice. */
  readonly resources?: readonly QuireClipboardResource[] | undefined;
}

/** Parsed private clipboard transfer with canonical slice and resources. */
export interface QuireInternalClipboardTransfer {
  /** Parsed ProseMirror slice owned by the receiving editor schema. */
  readonly slice: Slice;
  /** Validated extension-owned resources in deterministic payload order. */
  readonly resources: readonly QuireClipboardResource[];
}

/** Rich content before feature preparation and the final pasted-slice transforms. */
export interface QuireClipboardParsedData {
  /** Schema-parsed source slice, not yet processed by transformPasted. */
  readonly slice: Slice;
  /** Transformed, fragment-selected, sanitized external HTML; absent for private data. */
  readonly html?: string | undefined;
}

/** Explicit preparation context when committing a raw parsed rich slice. */
export interface QuireClipboardSlicePasteOptions {
  /** Transformed and sanitized external HTML from the rich reader. */
  readonly html?: string | undefined;
  /** Run transformPasted once after feature preparation; legacy slice callers already transformed it. */
  readonly transformSlice?: boolean | undefined;
  /** Require prepared resources and an owner-provided insertion instead of replacing the selection. */
  readonly requireResourcePlacement?: boolean | undefined;
}

/** Paste policy for a browser clipboard event. */
export interface QuireClipboardEventPasteOptions {
  /** Native text fallback read from the input proxy. */
  readonly inputValue?: string | null | undefined;
  /** Only process rich content with an explicitly owned placement. */
  readonly requireResourcePlacement?: boolean | undefined;
}

/** Rich clipboard payload derived from the current editor selection. */
export interface QuireClipboardSerializedData {
  /** Slice after copy transforms have been applied. */
  readonly slice: Slice;
  /** Plain text fallback written to text/plain. */
  readonly plainText: string;
  /** Sanitized HTML fallback written to text/html. */
  readonly html: string;
  /** Private JSON slice payload written to the QuireKit MIME. */
  readonly internal: string;
  /** Validated extension-owned resources written to the private payload. */
  readonly resources: readonly QuireClipboardResource[];
}

/** Clipboard formats supplied by a structural ProseMirror selection. */
export interface QuireClipboardSelectionSerializedData {
  /** Slice after structural selection extraction. */
  readonly slice: Slice;
  /** Optional static-display slice used only for semantic external HTML. */
  readonly htmlSlice?: Slice;
  /** Optional plain text override for text/plain. */
  readonly plainText?: string;
  /** Optional HTML override for text/html. */
  readonly html?: string;
}

/** Selection that can provide structural clipboard serialization. */
export interface QuireClipboardSerializableSelection extends Selection {
  /**
   * Serializes the selection into clipboard-ready structural formats.
   *
   * @returns Structural clipboard data for this selection.
   */
  readonly serializeClipboard: () => QuireClipboardSelectionSerializedData;
}

/** Options used to serialize an editor selection to clipboard formats. */
export interface QuireClipboardSelectionWriteOptions {
  /** Editor whose current selection should be serialized. */
  readonly editor: QuireEditor;
  /** Mounted view that initiated clipboard serialization. */
  readonly view?: QuireMountedEditorView | undefined;
  /** Clipboard adapter receiving MIME payloads. */
  readonly clipboardData: QuireClipboardData;
  /** DOM document used by PM DOMSerializer when one is available. */
  readonly ownerDocument?: Document | null;
}

/** Options used to serialize a slice to clipboard formats. */
export interface QuireClipboardSliceSerializeOptions {
  /** Editor whose schema owns the slice. */
  readonly editor: QuireEditor;
  /** Mounted view that initiated clipboard serialization. */
  readonly view?: QuireMountedEditorView | undefined;
  /** Slice that should be serialized for clipboard transfer. */
  readonly slice: Slice;
  /** DOM document used by PM DOMSerializer when one is available. */
  readonly ownerDocument?: Document | null;
}

/** Options used to read rich clipboard data into an editor slice. */
export interface QuireClipboardSliceReadOptions {
  /** Editor whose schema should parse incoming clipboard data. */
  readonly editor: QuireEditor;
  /** Mounted view that initiated clipboard parsing. */
  readonly view?: QuireMountedEditorView | undefined;
  /** Clipboard adapter containing MIME payloads. */
  readonly clipboardData: QuireClipboardData;
}

/** Result of composing every compatible feature-owned resource importer. */
export interface QuireClipboardResourcePastePreparation {
  /** Slice after every owner has applied target-local identity remapping. */
  readonly slice: Slice;
  /** Metadata mutations applied after the final slice replacement. */
  readonly contributions: readonly QuireClipboardResourcePasteContribution[];
  /** Remapped content of the carried resources, when any resource carries content. */
  readonly carried?: QuireClipboardCarriedContent | undefined;
}
