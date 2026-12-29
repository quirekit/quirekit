import type { WhiteboardSceneRenderer } from "@quirekit/whiteboard";
import { installExtensions, type AnyExtension } from "@quirekit/whiteboard-core";
import type { WhiteboardWorkspace } from "./extensions/types";
import type { WhiteboardEditorOptions } from "./types";

/** @param options - Host and document lifetime. @returns Framework-neutral drawing workspace. */
export async function createWhiteboardWorkspace<const E extends readonly AnyExtension[]=readonly []>(
  options: Omit<WhiteboardEditorOptions,"extensions"> & {readonly extensions?:E | undefined}
): Promise<WhiteboardWorkspace<E>> {
  const { mount } = await import("./runtime");
  options.signal?.throwIfAborted();
  return mount(options) as WhiteboardWorkspace<E>;
}

/** @param owner - Document providing rendering resources. @param extensions - Optional host definitions. @returns Lazy PNG preparation without mounting an editor. */
export function createWhiteboardSceneRenderer(owner: Document, extensions?: readonly AnyExtension[]): WhiteboardSceneRenderer {
  return async scene => {
    const [{ renderer }, { drawingExtensions }] = await Promise.all([import("./render/snapshot"), import("./extensions/preset")]);
    // Resolve declarative drawing hooks without starting interactive services in an offscreen preview.
    const registry = installExtensions(extensions ?? drawingExtensions);
    try {
      return await renderer(owner, registry.addInkRenderers)(scene);
    } finally {
      registry.destroy();
    }
  };
}
