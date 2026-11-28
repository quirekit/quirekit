import type { InjectionKey } from "vue";

/** Element tooltips of context-card actions are placed in, so they share the card's design tokens. */
export const editorUIContextCardPortal: InjectionKey<() => HTMLElement> = Symbol("editor-ui-context-card-portal");
