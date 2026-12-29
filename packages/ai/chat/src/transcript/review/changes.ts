import type { QuireDocumentChange, QuireDocumentFormatChange, QuireDocumentTextPiece } from "@quirekit/ai-runtime";

/** Kept text longer than this is shortened around the change. */
const keptLength = 24;

/** Format change text longer than this is shortened. */
const coveredLength = 24;

/**
 * Writes one format change as a short phrase, such as "取消加粗 · 方式。" or "对齐：居中 → 左对齐".
 * @param change - Format change.
 * @param locale - Product language.
 * @returns Phrase for people.
 */
export function describeFormatChange(change: QuireDocumentFormatChange, locale: "zh-CN" | "en"): string {
  const zh = locale === "zh-CN";
  let phrase: string;
  if (change.toggle) phrase = change.after !== null ? change.label : zh ? `取消${change.label}` : `Remove ${change.label}`;
  else if (change.before === null) phrase = `${change.label}${zh ? "：" : ": "}${change.after}`;
  else if (change.after === null) phrase = zh ? `取消${change.label}（原为${change.before}）` : `Remove ${change.label} (was ${change.before})`;
  else phrase = `${change.label}${zh ? "：" : ": "}${change.before} → ${change.after}`;
  return change.text === undefined ? phrase : `${phrase} · ${shorten(change.text, coveredLength)}`;
}

/**
 * Shortens long kept text so a rewritten block shows its change with a little context.
 * @param pieces - Text pieces of one block.
 * @returns Pieces whose kept text keeps only the characters next to a change.
 */
export function trimKeptText(pieces: readonly QuireDocumentTextPiece[]): QuireDocumentTextPiece[] {
  const side = keptLength / 2;
  return pieces.map((piece, index) => {
    const chars = [...piece.text];
    if (piece.kind !== "same" || chars.length <= keptLength) return piece;
    const first = index === 0;
    const last = index === pieces.length - 1;
    if (first && last) return piece;
    if (first) return { kind: "same", text: `…${chars.slice(-side).join("")}` };
    if (last) return { kind: "same", text: `${chars.slice(0, side).join("")}…` };
    return { kind: "same", text: `${chars.slice(0, side / 2).join("")}…${chars.slice(-side / 2).join("")}` };
  });
}

/**
 * @param text - Text to shorten.
 * @param length - Maximum characters.
 * @returns The text, or its start followed by an ellipsis.
 */
function shorten(text: string, length: number): string {
  const chars = [...text];
  return chars.length > length ? `${chars.slice(0, length).join("")}…` : text;
}

/**
 * @param change - SDK changes to one block in document order.
 * @param locale - Workspace language.
 * @returns One shared display row. A format-only change must remain visible without expanding the row.
 */
export function chatReviewChange(change: QuireDocumentChange, locale: "zh-CN" | "en") {
  const zh = locale === "zh-CN";
  const parts = change.table === undefined ? "" : tableParts(change.table, zh);
  const decided = change.decision === undefined ? "" : decisionOf(change.decision, zh);
  const excerpt = decided !== "" ? change.excerpt ? `${decided}${zh ? "：" : ": "}${change.excerpt}` : decided
    : parts !== "" ? change.excerpt ? `${parts}${zh ? "：" : ": "}${change.excerpt}` : parts
      : change.excerpt || (zh ? "空段落" : "Empty paragraph");
  const where = [change.section, change.kind === "edited" && !change.text && change.decision === undefined ? excerpt : undefined].filter(Boolean).join(" · ");
  const count = change.emptyBlocks;
  const empty = !count ? "" : zh ? "含 " + count + " 个空段落" : "with " + count + (count === 1 ? " empty paragraph" : " empty paragraphs");
  const tag = change.decision !== undefined ? change.decision.verdict === "accept" ? zh ? "接受" : "Accept" : zh ? "拒绝" : "Reject"
    : change.kind === "inserted" ? zh ? "新增" : "Added" : zh ? "删除" : "Removed";
  const changed = change.kind !== "edited" || change.text?.some(piece => piece.kind !== "same");
  const total = change.formats.length;
  return {
    change, excerpt, where, empty, tag, locate: zh ? "在文档中查看" : "Show in document",
    pieces: change.text && trimKeptText(change.text).map((piece, index) => ({
      ...piece, replacement: piece.kind === "inserted" && change.text?.[index - 1]?.kind === "removed"
    })),
    formats: change.formats.map(format => describeFormatChange(format, locale)),
    disclosure: changed && total > 1 ? zh ? total + " 项格式调整" : total + " formatting changes" : ""
  };
}

/**
 * @param table - Rows or columns a change adds or removes whole.
 * @param zh - Whether the interface is Chinese.
 * @returns Their name and number, such as 表格行（2 行）.
 */
function tableParts(table: NonNullable<QuireDocumentChange["table"]>, zh: boolean): string {
  const row = table.part === "row";
  if (zh) return `表格${row ? "行" : "列"}${table.count > 1 ? `（${table.count} ${row ? "行" : "列"}）` : ""}`;
  const name = row ? "table row" : "table column";
  return table.count > 1 ? `${table.count} ${name}s` : name[0]!.toUpperCase() + name.slice(1);
}

/**
 * @param decision - A tracked change the edit decided.
 * @param zh - Whether the product speaks Chinese.
 * @returns Whose change it is and what it does, such as "张三的删除".
 */
function decisionOf(decision: NonNullable<QuireDocumentChange["decision"]>, zh: boolean): string {
  const action = { insertion: zh ? "插入" : "insertion", deletion: zh ? "删除" : "deletion", replacement: zh ? "替换" : "replacement", property: zh ? "格式修订" : "formatting change" }[decision.action];
  return zh ? `${decision.reviewer}的${action}` : `${decision.reviewer}'s ${action}`;
}
