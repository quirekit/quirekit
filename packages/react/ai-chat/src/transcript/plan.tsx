import { useMemo, useState } from "react";
import { chatPlanView, directChatPlan, type AiChatController, type AiChatLocale, type ChatPlan } from "@quirekit/ai-chat/session";
import { QuireButton, QuireChatProcess, QuireIcon, QuireTextarea, QuireTypography } from "@quirekit/ui-react";
import type { useChatTools } from "../tools/workspace";

/** @param props - Current task projection and owning session. @returns Plan steps and the actions available for each one. */
export function TaskProgress({ task, locale, controller, tools }: {
  task: ChatPlan; locale: AiChatLocale; controller: AiChatController; tools: ReturnType<typeof useChatTools>;
}) {
  const view = useMemo(() => chatPlanView(task, locale), [task, locale]);
  const [edit, change] = useState(-1), [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false), [notice, report] = useState("");

  /** @param instruction - Explicitly selected adjustment. */
  async function direct(instruction: string): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      const result = await directChatPlan(controller, task.id, instruction, locale);
      if (result.sent) change(-1);
      report(result.notice);
    } finally { setBusy(false); }
  }

  return <QuireChatProcess processId={task.id} icon="listTree" title={view.title} meta={view.meta} defaultOpen={view.open}>
    <ol className="qk-ai-chat__task-steps">
      {view.rows.map((row, index) => <li key={index}>
        <QuireIcon name={row.icon} size={16}/><span>{row.label}</span>
        <QuireTypography as="span" variant="helper">{row.status}</QuireTypography>
        {row.detail && <div className="qk-ai-chat__step-controls">{row.detail}</div>}
        {row.state !== "done" && <div className="qk-ai-chat__step-controls">
          {task.settled ? <QuireButton size="sm" variant="text"
            onClick={() => tools.onAction({ actionId: "resume", messageId: task.messageId }, row.label)}>{view.resume}</QuireButton>
            : task.parallel && row.state === "running" ? <QuireButton size="sm" variant="text"
              onClick={() => controller.stopHelper?.(task.id, index)}>{view.stop}</QuireButton>
            : !task.parallel && controller.options.responder.steer && <>
              <QuireButton size="sm" variant="text" disabled={busy} onClick={() => void direct(row.skip)}>{view.skip}</QuireButton>
              {row.next && <QuireButton size="sm" variant="text" disabled={busy} onClick={() => void direct(row.next)}>{view.next}</QuireButton>}
              <QuireButton size="sm" variant="text" onClick={() => { change(edit === index ? -1 : index); setDraft(row.label); }}>{view.edit}</QuireButton>
              {edit === index && <>
                <QuireTextarea aria-label={view.field} value={draft} onValueChange={setDraft}/>
                <QuireButton variant="soft" size="sm" disabled={busy || !draft.trim()} onClick={() => void direct(row.prefix + draft)}>{view.send}</QuireButton>
              </>}
            </>}
        </div>}
      </li>)}
    </ol>
    <span role="status">{notice}</span>
  </QuireChatProcess>;
}
