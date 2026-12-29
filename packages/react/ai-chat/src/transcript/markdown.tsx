import { memo } from "react";
import { expandedCodeComponents, QuireMarkdown } from "@quirekit/incremark-react";
import type { AiChatLocale, chatMarkdownStatus } from "@quirekit/ai-chat/session";

/** @param props - Stable turn identity and the response or stored summary. @returns Trusted Markdown nodes with source blocks initially expanded in responses. */
function Answer({ content, identity, locale, status, summary }: {
  summary?:boolean; content:string; identity:string; locale:AiChatLocale; status:ReturnType<typeof chatMarkdownStatus>;
}) {
  return <QuireMarkdown content={content} identity={identity} locale={locale} status={status} {...(summary ? { className:"qk-ai-fold__summary" } : { components: expandedCodeComponents })}/>;
}

// Changes to the person's draft must not parse previous answers, reset reading
// position or recreate the code blocks a person has already collapsed.
export default memo(Answer);
