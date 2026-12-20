import type { SealDesign } from "../types";

/** How a library item's appearance was made, kept so it can be edited again. */
export type SealLibrarySource =
  | { /** Typed name in a handwriting-style font. */ readonly kind: "typed"; /** Text. */ readonly text: string; /** CSS font-family list. */ readonly font: string; /** Ink colour. */ readonly color: string }
  | { /** Hand-drawn strokes. */ readonly kind: "drawn"; /** Strokes of points in millimetres with pressure 0–1. */ readonly strokes: readonly SealStroke[]; /** Ink colour. */ readonly color: string }
  | { /** Uploaded picture with its background removed. */ readonly kind: "image" }
  | { /** Designed seal. */ readonly kind: "seal"; /** Design. */ readonly design: SealDesign };

/** One hand-drawn stroke. */
export interface SealStroke {
  /** Points in millimetres from the pad's top-left corner. */
  readonly points: readonly { readonly x: number; readonly y: number; readonly pressure: number }[];
}

/**
 * What a signing system bound to a library item, making it signable: the platform, its seal or certificate identity,
 * and what users are shown. The appearance it was bound with is fixed in the issued seal, so changing the appearance
 * drops the binding.
 */
export interface SealLibraryBinding {
  /** Seal source that made the binding. */ readonly source: string;
  /** Identity of the seal or certificate in that source. */ readonly id: string;
  /** Holder shown to users. */ readonly holder?: string;
  /** End of validity, as an ISO date. */ readonly validTo?: string;
  /** Whether the binding uses a test certificate. */ readonly test?: boolean;
  /** Digest of the appearance the binding was made for, so an edited appearance is recognised. */ readonly appearance: string;
}

/** A signature or seal a user saved. */
export interface SealLibraryItem {
  /** Identity. */ readonly id: string;
  /** Signature or seal. */ readonly kind: "signature" | "seal";
  /** Name shown in lists. */ readonly name: string;
  /** Appearance image. */ readonly png: Uint8Array;
  /** Physical size in millimetres. */ readonly size: { readonly width: number; readonly height: number };
  /** How the appearance was made. */ readonly source: SealLibrarySource;
  /** Binding to a signing system, when the item can sign. */ readonly binding?: SealLibraryBinding;
  /** Creation time, as an ISO date-time. */ readonly created: string;
}

/** Where the host keeps a user's signatures and seals: this browser, a server, or a cloud account. */
export interface SealLibraryStore {
  /** Durability of this store when the host reports it. */
  readonly persistence?: "session" | "persistent" | undefined;
  /** @returns Saved items, newest first. */
  list(): Promise<readonly SealLibraryItem[]>;
  /** Saves an item, replacing one with the same identity. @param item - Item. */
  save(item: SealLibraryItem): Promise<void>;
  /** Removes an item. @param id - Identity. */
  remove(id: string): Promise<void>;
  /**
   * Atomically changes an existing item when the host supports serialized updates.
   * @param id - Stable item identity.
   * @param change - Synchronous transformation, which may reject a stale binding or return undefined to keep the item.
   */
  update?(id: string, change: (item: SealLibraryItem | undefined) => SealLibraryItem | undefined): Promise<void>;
}

/** Outcome of asking a signing system to bind a library item: done, or waiting on the system's review or payment. */
export type SealBindResult =
  | {
      /** Completed binding. */
      readonly status: "bound";
      /** Platform identity and what users are shown; the library adds the source and appearance. */
      readonly binding: Omit<SealLibraryBinding, "source" | "appearance">;
    }
  | {
      /** Waiting for a platform decision or payment. */
      readonly status: "pending" | "payment-required";
      /** User-facing platform status. */
      readonly message: string;
      /** Platform page to continue on. */
      readonly url?: string;
    };
