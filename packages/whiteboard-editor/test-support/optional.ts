import type { AnyExtension } from "../src";
import { whiteboardExtensions, createWhiteboardSocketTransport } from "../src/extensions";

// The notes integration belongs to the host and may be absent in a public checkout.
export const integrations = import.meta.glob<{
  standaloneSearch?:()=>import("../src/books/search/types").WhiteboardSearchOptions;
  standaloneNotes?: (namespace: string) => AnyExtension;
}>("../../whiteboard-*/src/standalone.ts", { eager: true });
export const drawing = [...whiteboardExtensions];
export const socketTransport = createWhiteboardSocketTransport;
