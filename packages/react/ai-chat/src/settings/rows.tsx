import { providerLogo, type quireAiProviderText } from "@quirekit/ai-assistant/headless";
import { QuireButton, QuirePopconfirm } from "@quirekit/ui-react";
import type { ReactNode } from "react";

/** @param props - Provider identity. @returns An inert image or the first letter of its label. */
export function ProviderLogo({ logo, label, size = 20 }: { logo?: string | undefined; label: string; size?: number }) {
  const image = providerLogo(logo, label);
  const style = {width:size, height:size};
  return image.source ? <img className="qk-ai-provider-logo" src={image.source} alt="" style={style}/> :
    <span className="qk-ai-provider-logo qk-ai-provider-logo--initial" aria-hidden style={style}>{image.initial}</span>;
}

/** @param props - One saved connection and the active editor. @returns In-place editing without leaving the provider list. */
export function ProviderRow({ label, logo, status, edit, remove, description, children, t, busy }: {
  label:string; logo?:string | undefined; status:{tone:string; text?:string}; edit:()=>void;
  remove:()=>Promise<boolean>; description:string; children?:ReactNode; t:ReturnType<typeof quireAiProviderText>; busy:boolean;
}) {
  return <li className="qk-ai-provider-row" data-ai-provider-row data-open={children ? true : undefined}>
    <div className="qk-ai-provider-row__head">
      <div className="qk-ai-provider-row__identity qk-layout-row">
        <ProviderLogo label={label} logo={logo}/>
        <span className="qk-ai-provider-row__name qk-layout-truncate">{label}</span>
        <span className="qk-ai-provider-row__dot" data-tone={status.tone}/>
      </div>
      {status.text && <span className="qk-ai-provider-row__status" data-tone={status.tone}>{status.text}</span>}
      {!children && <span className="qk-ai-provider-row__actions qk-layout-row-tight">
        <QuireButton size="sm" variant="outline" color="neutral" disabled={busy} onClick={edit}>{t("edit")}</QuireButton>
        <QuirePopconfirm title={t("deleteTitle",label)} description={description} confirmLabel={t("remove")} danger confirmAction={remove}>
          <QuireButton size="sm" variant="ghost" color="danger" disabled={busy}>{t("remove")}</QuireButton>
        </QuirePopconfirm>
      </span>}
    </div>
    {children && <div className="qk-ai-provider-row__body">{children}</div>}
  </li>;
}
