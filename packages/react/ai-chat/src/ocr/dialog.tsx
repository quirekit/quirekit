import { useState } from "react";
import { quireAiOcrText, type QuireAiOcrPrompt } from "@quirekit/ai-assistant/headless";
import { EditorToolDialog } from "@quirekit/editor-ui-react";
import { QuireButton, QuireField, QuireSelect, QuireSpace, QuireTypography } from "@quirekit/ui-react";

/** @param props - Current page range, model choices and interface language.
 * @returns A single consent dialog with separate local, remote and cancel actions. */
export function AiOcrDialog({prompt, locale}: {prompt: QuireAiOcrPrompt; locale: string}) {
  const [choice, select] = useState<{prompt: QuireAiOcrPrompt; value: string}>();
  const selected = choice?.prompt === prompt ? choice.value : prompt.initial;
  const current = prompt.choices.find(item => item.value === selected);
  const text = quireAiOcrText(prompt.scope, locale);
  return <EditorToolDialog show locale={locale} title={text.title} width={460} height="auto"
    onClose={() => prompt.choose(null)} maskClosable footer={<>
      <QuireButton variant="text" onClick={() => prompt.choose(null)}>{text.cancel}</QuireButton>
      <QuireButton onClick={() => prompt.choose("")}>{text.useLocal}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={!current} onClick={() => prompt.choose(selected)}>{text.useAi}</QuireButton>
    </>}>
    <QuireSpace block orientation="vertical" gap="surfaceCompact">
      <QuireField label={text.model}>
        <QuireSelect label={text.model} items={prompt.choices} value={selected} width="100%"
          onValueChange={value => { if (value) select({prompt, value}); }}/>
      </QuireField>
      {current && <QuireTypography variant="body">{text.notice(current.origin)}</QuireTypography>}
      <QuireTypography variant="helper">{text.local}</QuireTypography>
    </QuireSpace>
  </EditorToolDialog>;
}
