import { useState } from "react";
import { validProviderHost, type quireAiProviderText } from "@quirekit/ai-assistant/headless";
import { QuireButton, QuireField, QuireInput } from "@quirekit/ui-react";

/** @param props - Saved host and form actions. @returns An address draft scoped to this row. */
export function HostForm({ initial, busy, error, t, cancel, submit }: {
  initial: string; busy: boolean; error: string; t: ReturnType<typeof quireAiProviderText>;
  cancel: () => void; submit: (address: string) => void;
}) {
  const [url, changeUrl] = useState(initial);
  const [problem, report] = useState("");
  return <div className="qk-ai-host-form">
    <p className="qk-ai-host-form__hint">{t("hostHelp")}</p>
    <QuireField label={t("serviceUrl")} width="100%">
      <QuireInput value={url} onValueChange={changeUrl} placeholder="https://ai.example.com" width="100%" spellCheck={false} data-ai-provider-host-url/>
    </QuireField>
    {(problem || error) && <p className="qk-ai-host-form__error" role="alert">{problem || error}</p>}
    <div className="qk-ai-host-form__actions">
      <QuireButton variant="outline" color="neutral" disabled={busy} onClick={cancel}>{t("cancel")}</QuireButton>
      <QuireButton color="primary" variant="solid" busy={busy} onClick={() => {
        if (!validProviderHost(url)) report(t("hostUrlInvalid"));
        else { report(""); submit(url.trim()); }
      }}>{t("connect")}</QuireButton>
    </div>
  </div>;
}
