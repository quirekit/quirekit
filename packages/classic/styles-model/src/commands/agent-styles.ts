import { defineCommand, type CommandSpec } from "@quirekit/core";
import { patchWordParagraphAiValue, resolveWordParagraphFormatting, type WordParagraphFormattingPatch } from "@quirekit/classic-paragraph-model";
import { resolveWordParagraphStyleRegistry } from "../model/registry";
import type { WordNamedCharacterStyle, WordParagraphStyleRegistry } from "../model/types";
import { applyWordStyleAgentText, wordStyleAgentParagraphProperties, wordStyleAgentParagraphValues, wordStyleAgentTextProperties } from "./agent";

/** A new style's definition as Agents write it. */
interface CreateStyleParams {
  /** Visible style name. */
  readonly name: string;
  /** Paragraph (default) or character style. */
  readonly kind?: "paragraph" | "character";
  /** Name of the same-kind style it builds on. */
  readonly basedOn?: string;
  /** Values in the notation of the style setting lines. */
  readonly set?: Readonly<Record<string, unknown>>;
}

/**
 * Describes creating a named paragraph or character style for Agents. A paragraph style builds on the default style
 * unless `basedOn` names another, as Word's New Style does.
 * @param run - Style creation command.
 * @returns Described command.
 */
export function describeWordStyleCreateCommand(run: CommandSpec): CommandSpec {
  return defineCommand({
    description: "Creates a named style: a paragraph style (default), applied with the `style` format, or a character style, applied with "
      + "`characterStyle`. `basedOn` names the style it builds on; `set` takes the values a 样式 setting line shows "
      + "(paragraph values only for a paragraph style).",
    category: "样式",
    params: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string", minLength: 1, maxLength: 253 },
        kind: { enum: ["paragraph", "character"] },
        basedOn: { type: "string", minLength: 1 },
        set: { type: "object", properties: { ...wordStyleAgentTextProperties, ...wordStyleAgentParagraphProperties }, additionalProperties: false }
      },
      additionalProperties: false
    },
    adapt: (value, { doc }) => {
      const params = value as CreateStyleParams;
      const kind = params.kind ?? "paragraph", set = params.set ?? {};
      const registry = resolveWordParagraphStyleRegistry(doc.attrs.wordStyleRegistry);
      if (kind === "character" && wordStyleAgentParagraphValues.some(name => name in set)) return null;
      const basedOn = params.basedOn === undefined
        ? kind === "paragraph" ? registry.defaultParagraphStyleId : null
        : findStyleId(registry, params.basedOn, kind);
      if (basedOn === undefined) return null;
      let paragraph: WordParagraphFormattingPatch = {};
      for (const name of wordStyleAgentParagraphValues) {
        // Each patch builds on the previous result, as spacing and indentation patches replace their whole group.
        if (name in set) paragraph = { ...paragraph, ...patchWordParagraphAiValue(resolveWordParagraphFormatting(paragraph), name, set[name] ?? null) };
      }
      return { name: params.name, kind, basedOn, text: applyWordStyleAgentText({}, set),
        ...(kind === "paragraph" && Object.keys(paragraph).length > 0 ? { paragraph } : {}) };
    },
    run
  });
}

/**
 * Describes changing an existing character style for Agents, named as `characterStyle` shows it.
 * @param run - Character style update command.
 * @returns Described command.
 */
export function describeWordCharacterStyleUpdateCommand(run: CommandSpec): CommandSpec {
  return defineCommand({
    description: "Changes an existing character style, named as the `characterStyle` format shows it; text using the style follows. "
      + "`set` takes character values; null returns a value to inheritance.",
    category: "样式",
    params: {
      type: "object",
      required: ["style", "set"],
      properties: {
        style: { type: "string", minLength: 1 },
        set: { type: "object", properties: wordStyleAgentTextProperties, minProperties: 1, additionalProperties: false }
      },
      additionalProperties: false
    },
    adapt: (value, { doc }) => {
      const params = value as { style: string; set: Readonly<Record<string, unknown>> };
      const registry = resolveWordParagraphStyleRegistry(doc.attrs.wordStyleRegistry);
      const id = findStyleId(registry, params.style, "character");
      const style = id === undefined || id === null ? undefined : registry.characterStyles?.[id];
      if (style === undefined || style.locked) return null;
      const next: WordNamedCharacterStyle = { ...style, text: applyWordStyleAgentText(style.text, params.set) };
      return { style: next };
    },
    run
  });
}

/**
 * @param registry - Style registry.
 * @param wanted - Style name or id, compared case-insensitively.
 * @param kind - Style family to search.
 * @returns Matching style id, or undefined when none matches.
 */
function findStyleId(registry: WordParagraphStyleRegistry, wanted: string, kind: "paragraph" | "character"): string | undefined {
  const key = wanted.toLowerCase();
  const styles = Object.values(kind === "paragraph" ? registry.styles : registry.characterStyles ?? {});
  return styles.find(style => style.name.toLowerCase() === key || style.id.toLowerCase() === key)?.id;
}
