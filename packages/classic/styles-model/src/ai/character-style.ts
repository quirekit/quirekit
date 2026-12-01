import type { QuireAiCapability } from "@quirekit/ai-contract";
import { resolveWordParagraphStyleRegistry } from "../model/registry";

/**
 * Character style of text, read and applied by name through the document's style registry. A linked style's name
 * applies its character half, as Word does when a linked style is applied to part of a paragraph.
 */
export const wordCharacterStyleAiCapability: QuireAiCapability = {
  kind: "format",
  name: "characterStyle",
  level: "character",
  present: { label: "字符样式" },
  description: "Character style name of the text, such as \"Strong\" or \"Emphasis\"; null removes it. The name of a linked paragraph style applies its character half.",
  schema: { type: "string", minLength: 1, examples: ["Strong", "Emphasis"] },
  read: target => {
    if (target.level !== "character") return undefined;
    const id = target.marks.find(mark => mark.type.name === "wordCharacterStyle")?.attrs.styleId;
    if (typeof id !== "string") return undefined;
    // Without the document the id is the best name available; a missing definition still matters to the model.
    if (target.doc === undefined) return id;
    return resolveWordParagraphStyleRegistry(target.doc.attrs.wordStyleRegistry).characterStyles?.[id]?.name ?? id;
  },
  apply: ({ tr, commands }, value) => {
    if (value === null) return commands.applyWordCharacterStyle({ styleId: null });
    const registry = resolveWordParagraphStyleRegistry(tr.doc.attrs.wordStyleRegistry);
    const wanted = String(value).toLowerCase();
    const matches = (style: { readonly id: string; readonly name: string }) => style.name.toLowerCase() === wanted || style.id.toLowerCase() === wanted;
    const character = Object.values(registry.characterStyles ?? {}).find(matches);
    const linked = Object.values(registry.styles).find(style => matches(style) && style.link)?.link;
    const styleId = character?.id ?? linked;
    return styleId !== undefined && styleId !== null && commands.applyWordCharacterStyle({ styleId });
  }
};
