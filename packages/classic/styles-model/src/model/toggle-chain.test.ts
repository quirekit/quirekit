import { describe, expect, it } from "vitest";
import {
  createDefaultWordParagraphStyleRegistry,
  resolveWordNamedCharacterStyle,
  resolveWordNamedParagraphStyle,
  type WordNamedCharacterStyle,
  type WordNamedParagraphStyle,
  type WordParagraphStyleRegistry,
  type WordStyleTextProperties
} from "./index";

/**
 * Builds a registry with a three-level paragraph chain and a two-level character chain.
 *
 * @param level2 - Text delta of the middle paragraph style.
 * @param level3 - Text delta of the leaf paragraph style.
 * @param emphasis - Text delta of the leaf character style, based on a bold one.
 * @returns Registry rooted at the default Normal style.
 */
function registryWith(level2: WordStyleTextProperties, level3: WordStyleTextProperties, emphasis: WordStyleTextProperties = {}): WordParagraphStyleRegistry {
  const registry = createDefaultWordParagraphStyleRegistry();
  const normal = registry.styles.Normal!;
  const derive = (id: string, basedOn: string, text: WordStyleTextProperties): WordNamedParagraphStyle =>
    ({ ...normal, id, name: id, role: "custom", basedOn, default: false, paragraph: {}, text });
  const character = (id: string, basedOn: string | null, text: WordStyleTextProperties) =>
    ({ id, name: id, basedOn, text }) as WordNamedCharacterStyle;
  return {
    ...registry,
    styles: {
      ...registry.styles,
      Level1: derive("Level1", "Normal", { fontFamilyEastAsia: "楷体" }),
      Level2: derive("Level2", "Level1", level2),
      Level3: derive("Level3", "Level2", level3)
    },
    characterStyles: { Strong: character("Strong", null, { toggles: { bold: true } }), Emphasis: character("Emphasis", "Strong", emphasis) }
  };
}

describe("Word toggle properties along a basedOn chain", () => {
  it("lets the nearest style's explicit false turn off an inherited toggle", () => {
    const text = resolveWordNamedParagraphStyle(registryWith({ toggles: { bold: true } }, { toggles: { bold: false, italic: true } }), "Level3").text;
    expect(text.fontWeight).not.toBe("bold");
    expect(text.fontStyle).toBe("italic");
    expect(text.fontFamilyEastAsia).toBe("楷体");
  });

  it("keeps a toggle on when parent and child both turn it on", () => {
    const text = resolveWordNamedParagraphStyle(registryWith({ toggles: { bold: true, italic: true } }, { toggles: { bold: true, italic: true } }), "Level3").text;
    expect(text).toMatchObject({ fontWeight: "bold", fontStyle: "italic" });
  });

  it("lets a descendant toggle replace an ancestor's absolute value", () => {
    const text = resolveWordNamedParagraphStyle(registryWith({ fontWeight: "bold" }, { toggles: { bold: false } }), "Level3").text;
    expect(text.fontWeight).not.toBe("bold");
  });

  it("resolves a character chain by override and toggles it against the paragraph", () => {
    const repeated = registryWith({}, {}, { toggles: { bold: true } });
    expect(resolveWordNamedCharacterStyle(repeated, "Emphasis", { fontWeight: "normal" }).text.fontWeight).toBe("bold");
    expect(resolveWordNamedCharacterStyle(repeated, "Emphasis", { fontWeight: "bold" }).text.fontWeight).toBe("normal");
    const cleared = registryWith({}, {}, { toggles: { bold: false } });
    expect(resolveWordNamedCharacterStyle(cleared, "Emphasis", { fontWeight: "bold" }).text.fontWeight).toBe("bold");
  });
});
