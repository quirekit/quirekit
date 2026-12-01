import type { QuireAiCapability } from "@quirekit/ai-contract";
import { resolveWordParagraphFormatting } from "../model";
import type { WordParagraphEastAsianLayout } from "../types";

/** Model-facing name, property, meaning and people-facing label of each East Asian line-layout switch. */
const switches: readonly { readonly name: string; readonly field: keyof WordParagraphEastAsianLayout; readonly description: string; readonly label: string }[] = [
  { name: "autoSpaceLatin", field: "autoSpaceLatin", description: "Adds space between Chinese/Japanese and Latin text (true); false keeps them tight.", label: "中文与西文间距" },
  { name: "autoSpaceNumber", field: "autoSpaceNumber", description: "Adds space between Chinese/Japanese text and numbers (true); false keeps them tight.", label: "中文与数字间距" },
  { name: "latinWordWrap", field: "wordWrap", description: "Keeps Latin words whole at line ends (true); false lets a word break anywhere.", label: "西文单词换行" },
  { name: "kinsoku", field: "kinsoku", description: "Applies East Asian line-breaking rules, so closing punctuation never starts a line (true).", label: "中文禁则" },
  { name: "overflowPunctuation", field: "overflowPunctuation", description: "Lets punctuation hang beyond the right edge of the line (true).", label: "标点溢出边界" },
  { name: "compressLineStartPunctuation", field: "compressLineStartPunctuation", description: "Compresses punctuation at the start of a line (true).", label: "行首标点压缩" }
];

/**
 * East Asian line-layout switches of Word paragraphs (Paragraph > Asian Typography), read and written as the
 * paragraph's own values; values inherited from the style are not shown.
 */
export const wordParagraphEastAsianAiCapabilities: readonly QuireAiCapability[] = switches.map(({ name, field, description, label }) => ({
  kind: "format",
  name,
  level: "paragraph",
  description,
  schema: { type: "boolean" },
  present: { label, value: value => value === true ? "开" : "关" },
  read: target => target.level === "paragraph" && target.node.attrs.wordParagraph !== undefined
    ? resolveWordParagraphFormatting(target.node.attrs.wordParagraph).eastAsianLayout[field] ?? undefined
    : undefined,
  apply: ({ tr, from, commands }, value) => {
    const layout = resolveWordParagraphFormatting(tr.doc.resolve(from).parent.attrs.wordParagraph).eastAsianLayout;
    return commands.setWordParagraphProperties({ properties: { eastAsianLayout: { ...layout, [field]: typeof value === "boolean" ? value : null } } });
  }
}));
