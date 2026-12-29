import type { Component, MaybeRefOrGetter } from "vue";
import type {} from "@quirekit/classic-editor/presentation";

declare module "@quirekit/classic-editor/presentation" {
  /** Augment only the default and Vue product declarations with concrete Vue component types. */
  interface ClassicEditorPresentation<Value> {
    /** A component mounted by the Vue workspace. */
    readonly component: Component;
    /** Reactive Vue sources accepted in addition to plain inputs. */
    readonly binding: MaybeRefOrGetter<Value>;
  }
}
