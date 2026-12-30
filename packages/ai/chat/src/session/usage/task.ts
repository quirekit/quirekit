import type { AiChatExecutionTraceEntry, AiChatLocale, AiChatWorkspaceOptions } from "../../types";
import { requestLabel } from "./label";
import { summarizeRequests } from "./summary";

/** @param ms - Reported duration. @param zh - Chinese text when true. @returns Seconds, including subsecond durations. */
function duration(ms: number | undefined, zh: boolean): string {
  return ms === undefined ? "—" : (ms < 100 ? "<0.1" : (ms / 1000).toFixed(1)) + (zh ? " 秒" : " s");
}

/** @param part - Token subset. @param all - Reported total. @returns Its share rounded to tenths. */
function percent(part: number, all: number): string {
  return all ? Math.round(part * 1000 / all) / 10 + "%" : "—";
}

/**
 * @param task - Settled task, with wall time covering all requests.
 * @param locale - Workspace language.
 * @returns One closed row, without inspecting any request details.
 */
export function chatTaskHeader(task: AiChatExecutionTraceEntry, locale: AiChatLocale) {
  const zh = locale === "zh-CN";
  const n = task.requests?.length ?? 0;
  const calls = zh ? n + " 次请求" : n + (n === 1 ? " request" : " requests");
  return { title:zh ? "本次用量" : "Task usage", meta:calls + " · " + duration(task.durationMs,zh) };
}

/**
 * Compute totals and request labels only for an open disclosure.
 * @param task - One task's sanitized request counters.
 * @param locale - Product language.
 * @param tools - How the host's own tools read.
 * @returns Localized totals and per-request measurements. Unreported counters never masquerade as zero.
 */
export function chatTaskDetails(task: AiChatExecutionTraceEntry, locale: AiChatLocale, tools?: AiChatWorkspaceOptions["tools"]) {
  const requests = task.requests ?? [];
  const total = summarizeRequests(requests);
  const numbers = new Intl.NumberFormat(locale);
  const count = (value?: number) => value === undefined ? "—" : numbers.format(value);
  const zh = locale === "zh-CN";
  const totals: [string,string][] = [];
  if (total.reported) {
    totals.push([zh ? "累计用量" : "Total usage",count(total.input + total.output) + " tokens"],
      [zh ? "输入" : "Input", count(total.input)],
      [zh ? "缓存命中" : "Cache hits", count(total.cacheRead) + " · " + percent(total.cacheRead,total.input)],
      [zh ? "未命中" : "Cache misses", count(total.input - total.cacheRead)]);
    if (total.cacheWrite) totals.push([zh ? "其中写入缓存" : "Of which written", count(total.cacheWrite)]);
    totals.push([zh ? "输出" : "Output", count(total.output)], [zh ? "其中思考" : "Reasoning",
      count(total.reasoning) + (total.reasoning !== undefined && total.output ? " · " + percent(total.reasoning,total.output) : "")],
      [zh ? "回复及工具参数" : "Answer and tool arguments", count(total.reasoning === undefined ? undefined : total.output - total.reasoning)]);
    if (total.summaries) totals.push([zh ? "其中上下文压缩" : "Context summaries", total.summaries + (zh ? " 次" : " calls") + " · "
      + count(total.summariesReported === total.summaries ? total.summaryTokens : undefined) + " tokens"]);
  }
  const rows = requests.map((row,index) => ({
    title:(index+1) + ". " + requestLabel(row,zh,tools), duration:duration(row.durationMs,zh),
    counts:row.tokens ? [
      (zh ? "输入 " : "In ") + count(row.tokens.input),
      (zh ? "命中 " : "Hits ") + count(row.tokens.cacheRead),
      (zh ? "未命中 " : "Misses ") + count(row.tokens.input - row.tokens.cacheRead),
      (zh ? "输出 " : "Out ") + count(row.tokens.output),
      (zh ? "思考 " : "Reasoning ") + count(row.tokens.reasoning)
    ] : undefined
  }));
  const report = total.reported === requests.length ? "" : zh ? "仅 " + total.reported + "/" + requests.length + " 次请求返回用量"
    : "Usage reported for " + total.reported + "/" + requests.length + " requests";
  const summary = zh ? `工具调用 ${total.tools} 次 · 失败 ${total.failures} 次 · 模型重试 ${total.retries} 次`
    : `${total.tools} tool calls · ${total.failures} failed · ${total.retries} model retries`;
  return { rows, totals, report, summary, label:zh ? "逐次请求" : "Individual requests", unavailable:zh ? "用量未返回" : "Usage unavailable",
    note:zh ? "累计输入包含重复上下文。单次耗时不含后续工具执行和审批等待。" : "Input includes repeated context. Request times exclude subsequent tools and approval waits." };
}
