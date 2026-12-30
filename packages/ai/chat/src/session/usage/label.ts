import type { QuireAiModelRequestUsage } from "@quirekit/ai-runtime";
import type { AiChatWorkspaceOptions } from "../../types";
import { describeTool } from "../../transcript/process/tools";

/**
 * @param request - One request and the tools started by its response.
 * @param zh - Whether to use Chinese labels.
 * @param tools - How the host's own tools read.
 * @returns A compact description without input or document text.
 */
export function requestLabel(request: QuireAiModelRequestUsage, zh: boolean, tools?: AiChatWorkspaceOptions["tools"]): string {
  const counts = new Map<string, number>();
  for (const name of request.tools) counts.set(name, (counts.get(name) ?? 0) + 1);
  const parts = Array.from(counts, ([name, count]) => {
    const label = describeTool(name, tools, zh ? "zh-CN" : "en")?.title ?? name;
    return count > 1 ? `${label} ×${count}` : label;
  });
  if (!parts.length) parts.push(request.summary ? (zh ? "压缩上下文" : "Context summary") : (zh ? "模型回复" : "Model response"));
  if (request.summaryReason === "threshold") parts.push(zh ? "达到阈值" : "Threshold");
  if (request.summaryReason === "overflow") parts.push(zh ? "超限恢复" : "Overflow recovery");
  if (request.contextBefore) parts.push((zh ? "压缩前 " : "Before ") + request.contextBefore.toLocaleString(zh ? "zh-CN" : "en"));
  if (request.contextAfterEstimate) parts.push((zh ? "压缩后约 " : "After ≈") + request.contextAfterEstimate.toLocaleString(zh ? "zh-CN" : "en"));
  if (request.summarizedMessages !== undefined && request.retainedMessages !== undefined) {
    parts.push(zh ? `压缩 ${request.summarizedMessages} 条，保留 ${request.retainedMessages} 条`
      : `${request.summarizedMessages} summarized, ${request.retainedMessages} kept`);
  }
  if (request.helper) parts.unshift(zh ? `助手 ${request.helper}` : `Helper ${request.helper}`);
  if (request.attempt > 1) parts.push(zh ? `第 ${request.attempt - 1} 次重试` : `Retry ${request.attempt - 1}`);
  if (request.toolFailures) parts.push(zh ? `${request.toolFailures} 次失败` : `${request.toolFailures} failed`);
  return parts.join(" · ");
}
