import { useState } from "react";
import { chatPreferenceForm, chatTools } from "@quirekit/ai-chat/session";
import { QuireButton, QuireDialogContent, QuireField, QuireSwitch, QuireTextarea, QuireTypography } from "@quirekit/ui-react";
import type { ChatToolScope } from "./types";

/** @param props - Current document and optional project scope. @returns An explicitly saved local preference form. */
export function Preferences({ controller, locale }: ChatToolScope) {
  const form = chatPreferenceForm(controller.options, locale);
  const [draft, change] = useState(form.read);
  const [notice, report] = useState("");
  return <QuireDialogContent title={chatTools(locale).preferences.label} width={540} height="auto" footer={<>
    {notice && <QuireTypography role="status" variant="helper">{notice}</QuireTypography>}
    <QuireButton variant="soft" color="primary" onClick={() => report(form.save(draft))}>{form.submit}</QuireButton>
  </>}>
    <div className="qk-ai-chat__library">
      <QuireField width="100%" label={form.personal}>{({controlProps}) =>
        <QuireTextarea {...controlProps} value={draft.personal} onValueChange={personal => change({...draft,personal})}
          width="100%" rows={2} maxLength={600} placeholder={form.personalHint}/>}</QuireField>
      {form.scope && <QuireField width="100%" label={form.scoped}>{({controlProps}) =>
        <QuireTextarea {...controlProps} value={draft.project} onValueChange={project => change({...draft,project})}
          width="100%" rows={2} maxLength={600} placeholder={form.scopedHint}/>}</QuireField>}
      <QuireTypography as="div" variant="helper">{form.disclosure}</QuireTypography>
      {form.showParallel && <QuireSwitch checked={draft.parallel} onCheckedChange={parallel => change({...draft,parallel: parallel === true})}
        label={form.parallel} description={form.cost}/>}
    </div>
  </QuireDialogContent>;
}
