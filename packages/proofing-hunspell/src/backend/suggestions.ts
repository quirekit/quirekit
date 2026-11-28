import type { Hunspell } from "hunspell-wasm";

/**
 * Keeps common English corrections visible when the source starts a sentence.
 * @param instance - Already loaded dictionary shared by inline and Worker backends.
 * @param word - Exact authored word.
 * @param language - Resolved dictionary key.
 * @returns Stable unique suggestions, preserving mixed-case queries unchanged.
 */
export function suggestHunspellSpelling(instance: Hunspell, word: string, language: string): readonly string[] {
  const original = instance.getSpellingSuggestions(word);
  if (!/^en(?:-|$)/iu.test(language) || !/^[A-Z][a-z]+$/u.test(word)) return original;
  const common = instance.getSpellingSuggestions(word.toLowerCase())
    .map(candidate => candidate[0]!.toUpperCase() + candidate.slice(1))
    .filter(candidate => instance.testSpelling(candidate));
  return [...new Set([...common, ...original])];
}
