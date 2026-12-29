import type { WordRevisionSocketsFactory } from "./sockets/factory";

declare module "@quirekit/core" {
  /** Word revision sockets of behavior extensions. */
  interface QuireExtensionConfig<
    Options extends object = object,
    Storage extends object = object
  > {
    /** Registers the extension's revision sockets; record keys are node names. */
    readonly addWordRevisionSockets?: WordRevisionSocketsFactory<Options, Storage>;
  }

  /** Word revision sockets of node extensions. */
  interface QuireNodeConfig<
    Options extends object = object,
    Storage extends object = object
  > {
    /** Registers the extension's revision sockets; record keys are node names. */
    readonly addWordRevisionSockets?: WordRevisionSocketsFactory<Options, Storage>;
  }

  /** Word revision sockets of mark extensions. */
  interface QuireMarkConfig<
    Options extends object = object,
    Storage extends object = object
  > {
    /** Registers the extension's revision sockets; record keys are node names. */
    readonly addWordRevisionSockets?: WordRevisionSocketsFactory<Options, Storage>;
  }
}

export {};
