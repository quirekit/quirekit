import type { QuireKitChatTextPart } from "@quirekit/ui";
import type { AiChatEvidence } from "../attachments/types";
import type { AiChatReferences } from "../document/types";
import type { AiChatLocale } from "../types";
import type { ChatSourceLog } from "./types";

/** @param state - Local turn lifecycle. @returns The corresponding incremental reader state. */
export function chatMarkdownStatus(state: QuireKitChatTextPart["state"]) {
  return state === "streaming" ? "receiving" : state === "stopped" || state === "error" ? state : "complete";
}

/**
 * @param source - Current document adapter. Older conversations may no longer have one.
 * @param key - Opaque identity from the selected mention.
 * @returns Whether the editor located the target and can be shown.
 */
export function locateChatReference(source: AiChatReferences | undefined, key: string): boolean {
  try { return !!source?.locate(key); } catch { return false; }
}

/**
 * @param log - Read-only evidence for one answer.
 * @param locale - Active language.
 * @returns Files in first-read order, with their latest audit and visible line/page references.
 */
export function chatSourceGroups(log: ChatSourceLog, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const labels = zh ? { coverage:"覆盖", body:"正文", match:"命中", range:"区域", picture:"页图", index:"目录" }
    : { coverage:"Coverage", body:"Text", match:"Match", range:"Cells", picture:"Page", index:"Index" };
  const files = new Map<string, AiChatEvidence[]>();
  for (const source of log.evidence) {
    const group = files.get(source.fileId);
    if (group) group.push(source);
    else files.set(source.fileId, [source]);
  }
  const groups = [...files.values()].map(rows => {
    const audit = rows.some(row => row.kind === "coverage");
    const last = [...rows].reverse().find(row => row.total !== undefined) ?? rows[0]!;
    const missing = last.missing?.join(", ");
    const links = rows.filter(row => row.kind !== "coverage").map(row => {
      const range = row.range ?? (row.from ? "L" + row.from + (row.to !== undefined && row.to !== row.from ? "–" + row.to : "") : "");
      return { row, label:[labels[row.kind], row.part, range].filter(Boolean).join(" ") };
    });
    return {
      id:last.fileId, name:last.name, links,
      coverage:last.total && last.complete !== undefined ? (zh ? "本轮完整读取" : "Full sections this turn") + " " + last.complete + " / " + last.total : "",
      missing:audit && missing && !log.pending ? (zh ? "尚未完整读取的部分 " : "Still unread ") + missing : "",
      resume:missing && !log.pending ? (zh ? "按目录核对遗漏，优先读取 " : "Check the index for omissions, starting with ") + last.name + " · " + missing : "",
      incomplete:audit && !!missing
    };
  });
  return { groups, open:groups.some(group => group.incomplete), title:zh ? "附件读取记录" : "Attachment reads",
    action:zh ? "继续核对未读部分" : "Review unread sections" };
}
