import type { CompactionLabel } from "./types";
import type { AiChatCompaction } from "../../conversations/types";
import { tokenAmount } from "../../session/usage/amounts";

/**
 * @param compaction - Reported state; absent on markers stored before states were reported.
 * @param locale - Display language.
 * @returns Marker wording.
 */
export function compactionLabel(compaction: AiChatCompaction | undefined, locale: "zh-CN" | "en"): CompactionLabel {
  const zh = locale === "zh-CN";
  const title = {
    running: zh ? "正在压缩上下文" : "Compacting context",
    completed: zh ? "上下文已压缩" : "Context compacted",
    stopped: zh ? "已停止压缩，原对话没有变化" : "Compaction stopped. The conversation is unchanged.",
    failed: zh ? "压缩失败，原对话没有变化" : "Compaction failed. The conversation is unchanged."
  }[compaction?.status ?? "completed"];
  const { before, after } = compaction ?? {};
  return { title, sizes: before === undefined || after === undefined ? ""
    : `${tokenAmount(before)} → ${zh ? "约 " : "~"}${tokenAmount(after)}` };
}

/** Headings the summary format fixes in English, whatever language the summary is written in. */
const headings: Readonly<Record<string, string>> = {
  "Goal": "目标",
  "Original Request": "原始要求",
  "Constraints & Preferences": "约束与偏好",
  "Progress": "进度",
  "Early Progress": "先前进度",
  "Done": "已完成",
  "In Progress": "进行中",
  "Blocked": "受阻",
  "Key Decisions": "关键决定",
  "Next Steps": "接下来",
  "Critical Context": "关键信息",
  "Context for Suffix": "后文所需信息"
};

/**
 * @param summary - Summary as the model wrote it.
 * @param locale - Display language.
 * @returns The summary with its fixed headings in the product language. Everything else stays as written.
 */
export function readableSummary(summary: string, locale: "zh-CN" | "en"): string {
  return locale === "en" ? summary
    : summary.replace(/^(#{2,3} )(.+?)[ \t]*$/gmu, (line, level: string, title: string) => Object.hasOwn(headings, title) ? level + headings[title] : line);
}

/**
 * @param compaction - Saved state or a legacy marker.
 * @param locale - Product language.
 * @param time - Readable wall-clock duration, when available.
 * @param all - Reader requested every preserved prompt.
 * @returns Display data without parsing the stored Markdown until opened.
 */
export function chatCompactionView(compaction: AiChatCompaction | undefined, locale: "zh-CN" | "en", time: string, all: boolean) {
  const zh = locale === "zh-CN";
  const status = compaction?.status ?? "completed";
  const { title, sizes } = compactionLabel(compaction, locale);
  const requests = compaction?.requests ?? [];
  const listed = 2;
  const remaining = all ? 0 : requests.length - listed;
  const value = compaction?.plan;
  const plan = value && [...value.done.map(label => ({ label, done: true, next: false })),
    ...value.remaining.map((label, index) => ({ label, done: false, next: index === 0 }))];
  const spent = time ? zh ? "用时 " + time + "。" : " Took " + time + "." : "";
  const note = (zh ? "上方对话仍可查看。之后的请求使用下面的内容，以及最近几条消息的原文。" : "The messages above stay readable. Later requests use the following, plus the most recent messages word for word.") + spent;
  return {
    status, title, sizes, note, plan, duration: status === "running" ? time : sizes,
    requests: all ? requests : requests.slice(0, listed),
    requestsTitle: zh ? "保留的原话" : "Your words, kept",
    count: zh ? requests.length + " 条" : requests.length,
    more: remaining > 0 ? zh ? "查看其余 " + remaining + " 条" : "Show " + remaining + " more" : "",
    planTitle: zh ? "当前计划" : "Current plan",
    planCount: value && plan ? value.done.length + " / " + plan.length : "",
    done: zh ? "已完成" : "Done", summary: zh ? "摘要" : "Summary",
    stop: zh ? "停止" : "Stop", retry: zh ? "重试" : "Retry"
  };
}
