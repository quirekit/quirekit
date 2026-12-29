import type { QuireExtensionThisContext } from "@quirekit/core";
import type { WordResource } from "./types";

/** Hook with which an extension declares its resources. */
export type WordResourceFactory<Options extends object, Storage extends object> =
  (this: QuireExtensionThisContext<Options, Storage>) => readonly WordResource[];

declare module "@quirekit/core" {
  /** Word resources declared by behavior extensions. */
  interface QuireExtensionConfig<Options extends object = object, Storage extends object = object> {
    /** Content its nodes only name, which copies, pastes and goes with them. */
    readonly addWordResources?: WordResourceFactory<Options, Storage>;
  }

  /** Word resources declared by node extensions. */
  interface QuireNodeConfig<Options extends object = object, Storage extends object = object> {
    /** Content its nodes only name, which copies, pastes and goes with them. */
    readonly addWordResources?: WordResourceFactory<Options, Storage>;
  }
}
