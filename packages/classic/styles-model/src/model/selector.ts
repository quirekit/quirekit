import type {
  WordParagraphStyleRegistry,
  WordParagraphStyleSelectorItem
} from "./types";

/**
 * Lists the quick styles of a document, as Word's style gallery does.
 *
 * Hidden and semi-hidden styles stay out; the style-management UI shows them.
 *
 * @param registry - Valid document paragraph style registry.
 * @returns Product-neutral compact selector entries in stable gallery order.
 */
export function createWordParagraphStyleSelectorItems(
  registry: WordParagraphStyleRegistry
): readonly WordParagraphStyleSelectorItem[] {
  return Object.values(registry.styles)
    .filter((style) => !style.hidden && !style.semiHidden && style.quickFormat)
    .map((style) => ({
      styleId: style.id,
      name: style.name,
      role: style.role,
      headingLevel: style.headingLevel,
      uiPriority: style.uiPriority ?? Number.MAX_SAFE_INTEGER
    }))
    .sort((left, right) =>
      left.uiPriority - right.uiPriority
      || left.name.localeCompare(right.name)
    );
}
