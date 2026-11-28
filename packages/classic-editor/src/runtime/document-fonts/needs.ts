import { normalizeQuireDocumentFontTheme, type QuireJSONContent } from "@quirekit/core";
import type { Node as PMNode } from "@quirekit/pm";
import type { ClassicDocumentFontNeeds } from "./types";

/** Keys holding one requested family name in canonical text, style and numbering attributes. */
const familyKey = /^fontFamily(?:Latin|HighAnsi|EastAsia|ComplexScript)?$/u;
/** Keys of a script-slot font map such as numbering `fonts` or a font-theme set. */
const slotKeys = new Set(["ascii", "hAnsi", "highAnsi", "eastAsia", "complexScript", "cs", "latin"]);
/** Attributes whose text is drawn beside the document text, such as ruby annotations. */
const drawnTextKeys = new Set(["annotation"]);
/** Subtrees that carry source XML rather than rendered formatting. */
const skippedKeys = new Set(["preservation", "rawXml", "litAstDocumentPreservation"]);

/**
 * @param document - Canonical document.
 * @returns Requested families, characters and bold use.
 */
export function readClassicDocumentFontNeeds(document: QuireJSONContent): ClassicDocumentFontNeeds {
  const collector = createFontNeedsCollector(document.attrs?.fontTheme);
  collector.visit(document, false);
  return collector.result();
}

/**
 * @param document - Document node.
 * @returns Requested families, characters and bold use.
 */
export function readClassicNodeFontNeeds(document: PMNode): ClassicDocumentFontNeeds {
  const collector = createFontNeedsCollector(document.attrs.fontTheme);
  collector.visit(document.attrs, false);
  document.descendants(node => {
    if (node.isText) collector.addText(node.text ?? "", node.marks.map(mark => mark.attrs));
    collector.visit(node.attrs, false);
    for (const mark of node.marks) {
      if (mark.type.name === "bold") collector.markBold();
      collector.visit(mark.attrs, false);
    }
  });
  return collector.result();
}

/** Accumulates font needs from canonical JSON or node attributes. */
interface FontNeedsCollector {
  /** Visits a JSON value; `slots` marks a script-slot font map. */
  readonly visit: (value: unknown, slots: boolean) => void;
  /** Adds one text run and the attributes of its marks. */
  readonly addText: (text: string, markAttrs: readonly unknown[]) => void;
  /** Records that some text is bold. */
  readonly markBold: () => void;
  /** Reads the accumulated needs. */
  readonly result: () => ClassicDocumentFontNeeds;
}

/**
 * @param fontThemeSource - Document font theme attribute.
 * @returns Collector seeded with the theme's families.
 */
function createFontNeedsCollector(fontThemeSource: unknown): FontNeedsCollector {
  const families = new Set<string>();
  const characters = new Set<string>();
  const runCharacters = new Map<string, Set<string>>();
  let bold = false;
  const theme = normalizeQuireDocumentFontTheme(fontThemeSource);
  for (const set of theme === null ? [] : [theme.body, theme.heading]) {
    for (const family of [set?.latin, set?.eastAsia, set?.complexScript, ...(set?.fallbacks ?? [])]) {
      if (typeof family === "string" && family !== "") families.add(family);
    }
  }
  /** @param text - Text run. @param markAttrs - Attributes of the run's marks. */
  const addText = (text: string, markAttrs: readonly unknown[]): void => {
    for (const character of text) characters.add(character);
    for (const attrs of markAttrs) {
      if (attrs === null || typeof attrs !== "object") continue;
      for (const [key, family] of Object.entries(attrs)) {
        if (typeof family !== "string" || family === "" || !familyKey.test(key)) continue;
        let run = runCharacters.get(family);
        if (run === undefined) runCharacters.set(family, run = new Set());
        for (const character of text) run.add(character);
      }
    }
  };
  /** @param value - JSON value. @param slots - Whether string members name script-slot families. */
  const visit = (value: unknown, slots: boolean): void => {
    if (Array.isArray(value)) { for (const item of value) visit(item, false); return; }
    if (value === null || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if (record.type === "text" && typeof record.text === "string") {
      addText(record.text, Array.isArray(record.marks) ? record.marks.map(mark => (mark as { attrs?: unknown } | null)?.attrs) : []);
    }
    if (record.type === "bold" || record.fontWeight === "bold" || record.bold === true) bold = true;
    for (const key in record) {
      if (skippedKeys.has(key)) continue;
      const member = record[key];
      if (typeof member === "string") {
        if (member !== "" && (familyKey.test(key) || (slots && slotKeys.has(key)))) families.add(member);
        else if (drawnTextKeys.has(key)) for (const character of member) characters.add(character);
      } else visit(member, key === "fonts");
    }
  };
  return {
    visit,
    addText,
    markBold: () => { bold = true; },
    result: () => ({
      families: [...families],
      characters: [...characters].join(""),
      runCharacters: new Map([...runCharacters].map(([family, run]) => [family, [...run].join("")])),
      bold
    })
  };
}
