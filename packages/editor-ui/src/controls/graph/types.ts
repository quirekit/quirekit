import type { rasterizeEditorGraph } from "../object/raster";

/** One serialized source and its immutable, matching PNG preview. */
export type EditorGraphPreview = Awaited<ReturnType<typeof rasterizeEditorGraph<string>>>;

/** Minimum engine capabilities for a source-backed drawing dialog. */
export interface EmbeddedGraphEngine {
  /** @returns Current editing permissions and IME ownership. */
  getState(): { composing?: boolean; readOnly?: boolean };
  /** @returns A single source-bound vector snapshot, including pending input. */
  exportSvg(): Promise<{source: string; svg: string; width: number; height: number}>;
  /** Return input ownership after failure feedback closes. */
  focus?(): void;
  /** @param locked - Prevent writes while a preview is prepared. */
  setReadOnly(locked: boolean): void;
}

/** Final disposition of a source-bound edit. */
export type EditorGraphResult = "saved" | "conflict" | "readonly" | "missing";

/** One mapped target. Calling release after commit is safe. */
export interface EditorGraphRequest<Source> {
  /** Original envelope containing the current revision. */
  readonly document: Source;
  /** @param source - Complete source with a matching preview. @returns Host decision. */
  commit(source: Source): EditorGraphResult | Promise<EditorGraphResult>;
  /** Release stale or canceled targets. */
  release(): void;
}

/** Immutable SVG publication inputs shared by components and programmatic dialogs. */
export interface EditorGraphSave<Source, Engine extends EmbeddedGraphEngine> {
  /** Source and authority to accept it. */ request: EditorGraphRequest<Source>;
  /** Engine producing this snapshot. */ engine: Engine;
  /** Browsing context rendering the immutable preview. */ owner: Document;
  /** Page background from the host theme. */ background: string;
  /** Ownership ends on unmount or source replacement. */ signal: AbortSignal;
  /** @param document - Original revision. @param raster - Exact exported source and PNG. @param signal - Dialog lifetime. @returns Next revision. */
  prepare: (document: Source, raster: EditorGraphPreview, signal: AbortSignal) => Source | Promise<Source>;
  /** @param value - Mirrors the synchronous input lock in declarative controls. */
  freeze?: (value: boolean) => void;
  /** @returns Completion of checkpoint cleanup, performed only after a successful host write. */
  accepted?: (() => Promise<unknown> | undefined) | undefined;
  /** @param engine - Editor before its temporary lock. @returns Selection recovery after an unsuccessful save. */
  preserveSelection?: ((engine: Engine) => () => void) | undefined;
}

/** Common projection of host-owned preview envelopes. Product-specific validators own all remaining fields. */
export interface EditorPreviewEnvelope {
  /** Name offered to host storage. */ readonly title: string;
  /** Absent or linked previews require no work. */
  readonly preview: { readonly dataUrl?: string; readonly width: number; readonly height: number } | null;
}

/** @param image - PNG preview bytes. @param context - Name and ownership. @returns The durable public address. */
export type EditorPreviewUpload = (image: Blob, context: { signal: AbortSignal; name: string }) => Promise<string>;
