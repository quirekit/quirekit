import type { QuireAiCapability } from "@quirekit/ai-contract";
import { resolveWordParagraphFormatting } from "../model";
import type { WordParagraphMeasurement, WordParagraphTabAlignment, WordParagraphTabStop } from "../types";

/** Tab alignments an Agent can set; `num` and `clear` are producer-specific and stay as read. */
const alignments = ["start", "center", "end", "decimal", "bar"] as const;

/** Leader characters Word offers. */
const leaders = ["none", "dot", "hyphen", "underscore", "middleDot", "heavy"] as const;

/** One tab stop as Agents read and write it. */
interface AgentTabStop {
  /** Position from the text start, such as "4cm", "120pt" or "8char". */
  readonly position: string;
  /** Text alignment at the stop. */
  readonly alignment: string;
  /** Leader filling the space before the stop. */
  readonly leader?: string;
}

/**
 * @param measurement - Paragraph measurement.
 * @returns Points, or characters for a character-relative position.
 */
function writePosition(measurement: WordParagraphMeasurement): string {
  return measurement.unit === "dxa" ? `${Math.round(measurement.value / 2) / 10}pt` : `${measurement.value / 100}char`;
}

/**
 * @param value - Position such as "4cm", "120pt" or "8char".
 * @returns Paragraph measurement, or null for an unreadable value.
 */
function readPosition(value: string): WordParagraphMeasurement | null {
  const match = /^([0-9]+(?:\.[0-9]+)?)(pt|cm|char)$/u.exec(value);
  if (match === null) return null;
  const amount = Number(match[1]);
  if (match[2] === "char") return { unit: "character", value: Math.round(amount * 100) };
  return { unit: "dxa", value: Math.round(match[2] === "pt" ? amount * 20 : amount * 1440 / 2.54) };
}

/** Custom tab stops of a Word paragraph, in position order. */
export const wordParagraphTabsAiCapability: QuireAiCapability = {
  kind: "format",
  name: "tabs",
  level: "paragraph",
  description: "Custom tab stops in position order, such as [{position:\"4cm\", alignment:\"center\"}, {position:\"15cm\", alignment:\"end\", leader:\"dot\"}]; "
    + "positions are measured from the text start in pt, cm or char; null returns to the default stops.",
  schema: {
    type: "array",
    maxItems: 64,
    examples: [[{ position: "4cm", alignment: "center" }, { position: "15cm", alignment: "end", leader: "dot" }]],
    items: {
      type: "object",
      required: ["position", "alignment"],
      properties: {
        position: { type: "string", pattern: "^[0-9]+(\\.[0-9]+)?(pt|cm|char)$" },
        alignment: { enum: [...alignments] },
        leader: { enum: [...leaders] }
      },
      additionalProperties: false
    }
  },
  present: { label: "制表位", value: value => (value as AgentTabStop[]).map(stop => `${stop.position} ${stop.alignment}`).join("，") },
  read: target => {
    if (target.level !== "paragraph" || target.node.attrs.wordParagraph === undefined) return undefined;
    const tabs = resolveWordParagraphFormatting(target.node.attrs.wordParagraph).tabs;
    if (tabs === null || tabs.length === 0) return undefined;
    return tabs.map((stop): AgentTabStop => ({ position: writePosition(stop.position), alignment: stop.alignment,
      ...(stop.leader === undefined || stop.leader === null || stop.leader === "none" ? {} : { leader: stop.leader }) }));
  },
  apply: ({ commands }, value) => {
    if (value === null) return commands.setWordParagraphProperties({ properties: { tabs: null } });
    const stops: WordParagraphTabStop[] = [];
    for (const stop of value as AgentTabStop[]) {
      const position = readPosition(stop.position);
      if (position === null) return false;
      stops.push({ position, alignment: stop.alignment as WordParagraphTabAlignment, ...(stop.leader === undefined ? {} : { leader: stop.leader }) });
    }
    return commands.setWordParagraphProperties({ properties: { tabs: stops } });
  }
};
