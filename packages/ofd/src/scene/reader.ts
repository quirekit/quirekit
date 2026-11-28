import type { OFDSourceDocument } from "../preservation/source";
import { readSceneSnapshot } from "./read/document";
import type { SceneSnapshot } from "./read/types";
import type { OFDSceneDocument } from "./types";

/** A view-owned reader retaining one read-only scene within page and asset budgets. */
export class OFDSceneReader {
  #snapshot: SceneSnapshot | undefined;

  /**
   * Reuses unchanged pages while deriving current resources, order and diagnostics.
   * @param source - Current canonical source, including history or replacement packages.
   * @returns Reader-owned display data that consumers must treat as read-only.
   */
  read(source: OFDSourceDocument): OFDSceneDocument {
    if (this.#snapshot?.source === source) {
      return this.#snapshot.scene;
    }

    const next = readSceneSnapshot(source, this.#snapshot);
    const bytes = [...next.assets.values()].reduce(
      (total, data) => total + (data?.byteLength ?? 0),
      0
    );
    // Oversized scenes remain readable, with complete derivation on the next call.
    this.#snapshot =
      next.pages.size <= 2_000 && next.assets.size <= 20_000 && bytes <= 128 * 1024 * 1024
        ? next
        : undefined;
    return next.scene;
  }

  /** Releases the current scene, source and dependency proofs. */
  clear(): void {
    this.#snapshot = undefined;
  }
}
