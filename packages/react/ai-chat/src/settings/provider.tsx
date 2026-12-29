import { useEffect, useRef, useState } from "react";
import { loadProviderModels, prepareProviderAddress, providerConnectionOptions, providerFormError, quireAiProviderText,
  QuireAiProviderModelsError, type QuireAiProviderEdit, type QuireAiProviderPlugin, type QuireAiProviderCheck } from "@quirekit/ai-assistant/headless";
import { QuireButton, QuireCollapsible, QuireField, QuireIcon, QuireInput, QuireSegmented, QuireSelect, QuireTag } from "@quirekit/ui-react";
import { ModelCatalog } from "./catalog";

/** @param props - Saved or new provider and its connection rules. @returns A local draft committed only on save. */
export function ProviderForm({ initial, plugin, locale, busy, onCancel, onSave, ownerDocument, managed, error }: {
  initial: QuireAiProviderEdit; plugin: QuireAiProviderPlugin | undefined; locale: string; busy: boolean;
  ownerDocument: Document; managed: boolean; error: string; onCancel: () => void;
  onSave: (edit: QuireAiProviderEdit, check?: QuireAiProviderCheck) => void;
}) {
  const t = quireAiProviderText(locale);
  const [edit, change] = useState(initial);
  const [check, record] = useState<QuireAiProviderCheck>();
  const [problem, report] = useState(""), [signing, sign] = useState(false);
  const web = plugin?.id === "open-webui";
  const [extension, pair] = useState(web && !managed && (!!initial.sessionOnly || (!initial.apiKey && !initial.baseUrl)));
  const [advanced, expand] = useState(web || !plugin || !initial.models.length);
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, []);
  const { protocols, auths } = providerConnectionOptions(t);

  /** @param next - Changes invalidating pending operations for the previous connection. */
  function patch(next: Partial<QuireAiProviderEdit>): void {
    generation.current++;
    sign(false);
    change(old => ({...old,...next}));
    report("");
    record(undefined);
  }
  /** @returns A copy for the current connection, or nothing until the address is suitable. */
  function prepare() {
    const form = {...edit};
    const issue = prepareProviderAddress(form, web, extension, locale);
    report(issue);
    return issue ? undefined : form;
  }
  /** Ignore a response for a different address or a closed dialog. */
  async function lookup(): Promise<void> {
    const form = prepare();
    if (!form) return;
    const token = ++generation.current;
    sign(false);
    record({status:"testing"});
    try {
      const models = await loadProviderModels(form);
      if (generation.current !== token) return;
      if (extension) {
        const available = new Set(models.map(item => item.id));
        change(old => ({...old, models:old.models.filter(item => available.has(item.id))}));
      }
      record({status:"connected",models});
    } catch (cause) {
      if (generation.current !== token) return;
      record({status:"error",message:cause instanceof QuireAiProviderModelsError ? cause.localized(locale) : t("failed")});
    }
  }
  /** Bind the plugin account flow to the application window that owns this form. */
  async function signIn(): Promise<void> {
    if (!plugin?.signIn || managed || signing) return;
    const token = ++generation.current;
    sign(true);
    record(undefined);
    report("");
    try {
      const { apiKey, model } = await plugin.signIn({ownerDocument});
      if (generation.current === token) change(old => ({...old,apiKey,models:model && !old.models.some(item => item.id === model)
        ? [{id:model}, ...old.models] : old.models}));
    } catch (reason) {
      if (generation.current === token) report(reason instanceof Error && reason.message || t("signInError",plugin.label));
    } finally { if (generation.current === token) sign(false); }
  }
  /** Validate the connection before handing it to the settings authority. */
  function submit(): void {
    const form = prepare();
    if (!form) return;
    const issue = providerFormError(form, !plugin, extension, check, locale);
    if (issue) { report(issue); expand(true); }
    else onSave(form, check);
  }
  const catalog = <ModelCatalog models={edit.models} check={check} managed={managed} paired={extension} t={t}
    update={models => change({...edit,models})} lookup={lookup}/>;
  const address = <QuireField label={t(web ? "serviceUrl" : "apiUrl")} width="100%">
    <QuireInput value={edit.baseUrl} spellCheck={false} onValueChange={baseUrl =>
      patch({baseUrl,apiKey:"",sessionOnly:false,...web && {models:[]}})}
      width="100%" placeholder={web ? extension ? "http://192.168.1.100" : "https://ai.example.com" : "https://api.example.com/v1"}/>
  </QuireField>;
  return <div className="qk-ai-provider-form">
    {web && <>
      {!managed && <QuireField label={t("connectAuth")} width="100%">
        <QuireSegmented label={t("connectAuth")} value={extension ? "tab" : "key"}
          items={[{value:"tab",label:t("connectTabMode")},{value:"key",label:t("apiKey")}]}
          onValueChange={value => { pair(value === "tab"); patch({apiKey:"",sessionOnly:false}); }}/>
      </QuireField>}
      {address}
      <WebUiGuide address={edit.baseUrl} extension={extension} t={t}/>
    </>}
    {!plugin && <>
      <QuireField label={t("serviceName")} width="100%">
        <QuireInput value={edit.label} onValueChange={label => change({...edit,label})} width="100%" placeholder={t("example")} spellCheck={false}/>
      </QuireField>
      {address}
    </>}
    {plugin?.signIn && !managed && <div className="qk-ai-provider-form__sign-in qk-layout-row">
      <QuireButton variant="outline" color="neutral" busy={signing} onClick={signIn}>{t("signIn",plugin.label)}</QuireButton>
      <span className="qk-ai-provider-form__hint">{t("signInHint")}</span>
    </div>}
    {!extension && <QuireField label={t("apiKey")} width="100%" {...managed && {description:t("keyHelp")}}>
      <QuireInput value={edit.apiKey} onValueChange={apiKey => patch({apiKey})} type="password"
        visibilityToggle width="100%" placeholder="sk-…" autoComplete="off" spellCheck={false}/>
    </QuireField>}
    {!web && plugin?.keyUrl && !managed && <QuireButton variant="link" size="sm" className="qk-ai-provider-form__key-link"
      trailing={<QuireIcon name="externalLink" size={16}/>}
      onClick={() => ownerDocument.defaultView?.open(plugin.keyUrl,"_blank","noopener,noreferrer")}>{t("getKey",plugin.label)}</QuireButton>}
    {check?.status === "connected" && <p className="qk-ai-provider-form__status qk-layout-row" data-tone="ok" role="status">
      <QuireIcon name="circleCheck" size={16}/>{t("found",check.models.length)}</p>}
    {check?.status === "error" && <p className="qk-ai-provider-form__status qk-layout-row" data-tone="error" role="alert">
      <QuireIcon name="circleAlert" size={16}/>{check.message}</p>}
    {web ? (!extension || check?.status === "connected") && catalog :
      <QuireCollapsible title={t("advanced")} open={advanced} onOpenChange={expand} variant="plain" size="sm" indicatorPlacement="inline"
        trigger={<span className="qk-ai-provider-form__summary qk-layout-row">
          <span className="qk-layout-fixed">{t("advanced")}</span>
          {edit.models[0] && <QuireTag variant="outline" truncate {...edit.models.length > 1 &&
            {label:edit.models[0].id + ", " + t("count",edit.models.length),trailing:"+"+(edit.models.length-1)}}>{edit.models[0].id}</QuireTag>}
        </span>}>
        <div className="qk-ai-provider-form__advanced">
          {plugin && address}
          <div className="qk-ai-provider-form__row qk-layout-form">
            <QuireField label={t("apiType")} width="100%">
              <QuireSelect label={t("apiType")} value={edit.protocol} items={protocols} width="100%"
                onValueChange={value => { if (value) patch({ protocol:value as QuireAiProviderEdit["protocol"] }); }}/>
            </QuireField>
            <QuireField label={t("authentication")} width="100%">
              <QuireSelect label={t("authentication")} value={edit.authScheme} items={auths} width="100%"
                onValueChange={value => { if (value) patch({ authScheme:value as QuireAiProviderEdit["authScheme"] }); }}/>
            </QuireField>
          </div>
          {catalog}
        </div>
      </QuireCollapsible>}
    {(problem || error) && <p role="alert" className="qk-ai-provider-form__status qk-layout-row" data-tone="error">{problem || error}</p>}
    <div className="qk-ai-provider-form__actions">
      <QuireButton variant="outline" color="neutral" disabled={busy} onClick={onCancel}>{t("cancel")}</QuireButton>
      {extension && check?.status !== "connected" ?
        <QuireButton color="primary" variant="solid" busy={check?.status === "testing"} disabled={!edit.baseUrl.trim()} onClick={lookup}>{t("fetch")}</QuireButton> :
        <QuireButton color="primary" variant="solid" busy={busy} data-ai-provider-save onClick={submit}>{t("save")}</QuireButton>}
    </div>
  </div>;
}

/** @param props - Current connection choice. @returns Localized pairing help for the active authentication mode. */
function WebUiGuide({ address, extension, t }: {
  address:string; extension:boolean; t:ReturnType<typeof quireAiProviderText>;
}) {
  return <>
      {/^http:/i.test(address.trim()) && <p className="qk-ai-webui-warning" role="status">{t(extension ? "connectWarning" : "keyWarning")}</p>}
      {extension && <div className="qk-ai-webui-guide">
        <strong>{t("connectTitle")}</strong>
        <ol><li>{t("connectServer")}</li><li>{t("connectTab")}</li></ol>
        <span>{t("connectKeep")}</span>
      </div>}
  </>;
}
