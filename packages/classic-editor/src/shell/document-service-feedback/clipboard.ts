import type { ClassicEditorDocumentServiceFeedback } from "./types";

/**
 * Copies the complete technical evidence as stable plain text for support.
 * @param feedback - Current outcome and its original report records.
 * @returns Paste-ready technical report.
 */
export function formatDocumentServiceFeedbackForClipboard(
  feedback: ClassicEditorDocumentServiceFeedback
): string {
  const lines = [
    "QuireKit Document Service Report",
    ...(feedback.operation === undefined ? [] : [`operation: ${feedback.operation}`]),
    ...(feedback.serviceId === undefined ? [] : [`service: ${feedback.serviceId}`]),
    `tone: ${feedback.tone}`,
    `result: ${feedback.title}`,
    ...(feedback.summary === undefined ? [] : [`summary: ${feedback.summary}`]),
    `items: ${feedback.items.length}`
  ];
  for (const [index, item] of feedback.items.entries()) {
    lines.push("", `[${index + 1}] ${item.code}`);
    if (item.path !== undefined) lines.push(`path: ${item.path}`);
    if (item.severity !== undefined) lines.push(`severity: ${item.severity}`);
    if (item.disposition !== undefined) lines.push(`disposition: ${item.disposition}`);
    lines.push(`message: ${item.message}`);
  }
  return lines.join("\n");
}
