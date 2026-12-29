import { StarterKit, type AnyExtension } from "../src";

// Optional application integrations are absent in the base distribution and in guest sessions.
export const integrations = import.meta.glob<{
  standaloneTransport?: (options: unknown) => unknown;
  standaloneExtension?: () => AnyExtension;
  standaloneNotes?: (namespace: string) => AnyExtension;
}>("../../whiteboard-*/src/standalone.ts", { eager: true });
export const drawing = [StarterKit, ...Object.values(integrations).flatMap(m => m.standaloneExtension ? [m.standaloneExtension()] : [])];
export const socketTransport = Object.values(integrations).find(m => m.standaloneTransport)?.standaloneTransport;
