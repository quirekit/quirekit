import type { QuireExtensionThisContext } from "@quirekit/core";
import type { WordRevisionSockets } from "./types";

/**
 * Extension hook that registers an extension's revision sockets; `this` carries the extension's name, options and
 * storage, as in every other extension hook.
 */
export type WordRevisionSocketsFactory<Options extends object, Storage extends object> = (
  this: QuireExtensionThisContext<Options, Storage>
) => WordRevisionSockets;
