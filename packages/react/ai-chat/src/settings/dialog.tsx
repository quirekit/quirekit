import { useEffect, useMemo, useRef, useState } from "react";
import { applyProviderEdit, connectQuireAiHost, customEdit, disconnectQuireAiHost, editOfEntry, editOfPlugin,
  quireAiBuiltinProviders, quireAiProviderEntries, quireAiProviderText, removeProviderEntry, providerCheckKey,
  providerDisplayLabel, providerRowStatus, providerSettingsNote, providerSettingsTitle, watchProviderHost,
  type createQuireAiProviderState, type QuireAiProviderEdit, type QuireAiProviderCheck, type QuireAiProviderPlugin, type QuireAiProviderSettingsDraft,
  type QuireAiProviderSettingsHandle } from "@quirekit/ai-assistant/headless";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireField, QuireFieldset, QuireIcon,
  QuireLocaleProvider, QuireIconProvider, quireIconRegistry, QuireThemeProvider, defaultTheme, useQuireKitTheme,
  QuireSegmented, QuireSelect } from "@quirekit/ui-react";
import { HostForm } from "./host";
import { ProviderForm } from "./provider";
import { ProviderLogo, ProviderRow } from "./rows";

/** @param props - Provider authority and the presentation of the calling editor. @returns Native connection settings. */
export function ModelSettings({ state, locale, theme, onClose, plugins: supplied }: {
  state: ReturnType<typeof createQuireAiProviderState>; locale: string; onClose: () => void;
  theme?: NonNullable<Parameters<QuireAiProviderSettingsHandle["open"]>[0]>["theme"] | undefined;
  plugins?: readonly QuireAiProviderPlugin[] | undefined;
}) {
  const inherited = useQuireKitTheme();
  const en = locale.startsWith("en"), t = quireAiProviderText(locale);
  const managed = state.managed !== undefined;
  const plugins = useMemo(() => (supplied ?? state.providers ?? quireAiBuiltinProviders)
    .map(item => en && item.englishLabel ? {...item,label:item.englishLabel} : item), [en, supplied, state.providers]);
  const [opened, open] = useState<string>(), [kind, setKind] = useState(plugins.length ? "provider" : "custom");
  const [pluginId, setPlugin] = useState(plugins[0]?.id);
  const [draft, update] = useState(state.draft);
  const [busy, saving] = useState(false), [error, report] = useState("");
  const [hostState, setHostState] = useState<"checking" | "ok" | "error">("checking");
  const returnTo = useRef<HTMLElement | null>(null);
  const checks = useRef(new Map<string, QuireAiProviderCheck>());
  const entries = quireAiProviderEntries(draft.profiles, plugins);
  const current = entries.find(row => row.key === opened);
  const adding = opened === "add", host = opened === "host" || adding && kind === "host";
  const plugin = adding ? kind === "provider" ? plugins.find(item => item.id === pluginId) : undefined : current?.plugin;
  const viaHost = draft.mode === "host";
  const providers = plugins.map(item => ({ value:item.id, label:item.label }));
  useEffect(() => watchProviderHost(viaHost ? draft.hostUrl : undefined, setHostState), [viaHost,draft.hostUrl]);
  const hint = state.description ?? providerSettingsNote(en, state.managed) ??
    t(!viaHost ? "directHint" : hostState === "error" ? "offlineHint" : "hostHint");
  /** @param key - Row or add form to show. */
  function show(key?: string): void { open(key); report(""); }
  /** @param next - Complete settings to validate and store. @returns Whether the change succeeded. */
  async function save(next: QuireAiProviderSettingsDraft) {
    saving(true);
    report("");
    try {
      update(await state.save(next));
      open(undefined);
      return true;
    } catch (reason) {
      report(reason instanceof Error && reason.message || t("saveFailed"));
      return false;
    } finally { saving(false); }
  }
  const hostProps = { initial:draft.hostUrl, busy, error, t, cancel:() => show(),
    submit:(address: string) => { void save(connectQuireAiHost(draft,address)); } };
  const formProps = { locale, plugin, ownerDocument:state.ownerDocument, managed, error, busy,
    initial:current ? editOfEntry(current) : plugin ? editOfPlugin(plugin) : customEdit(),
    onCancel:() => show(),
    onSave:async (edit:QuireAiProviderEdit, check?:QuireAiProviderCheck) => {
      if (await save(applyProviderEdit(draft,current,edit,plugin)) && check) checks.current.set(providerCheckKey(edit),check);
    } };

  return <QuireThemeProvider theme={theme ?? inherited ?? defaultTheme}>
    <QuireLocaleProvider locale={en ? "en" : "zh-CN"}><QuireIconProvider registry={quireIconRegistry}>
      <QuireDialogRoot open onFocusOutside={event => {
        const target = event.detail.target;
        const view = state.ownerDocument.defaultView;
        if (view && target instanceof view.HTMLElement && !returnTo.current) returnTo.current = target;
        event.preventDefault();
      }} finalFocusEl={() => returnTo.current?.isConnected ? returnTo.current : null}
        onOpenChange={visible => { if (!visible && !busy) { state.close(); onClose(); } }}>
        <QuireDialogContent title={providerSettingsTitle(en,state.managed)} size="medium" width={560} height="auto"
          className="qk-ai-settings" data-ai-provider-settings-dialog="true">
          <section className="qk-ai-models-page">
            {(managed || viaHost || !adding || plugin?.id !== "open-webui") && <p className="qk-ai-models-page__hint">{hint}</p>}
            <ul className="qk-ai-models-page__rows">
              {viaHost && <ProviderRow label={t("host")} t={t} busy={busy} edit={() => show("host")}
                status={{tone:hostState === "checking" ? "idle" : hostState,
                  text:draft.hostUrl + (hostState === "ok" ? "" : " · " + t(hostState === "error" ? "offline" : "checking"))}}
                description={t("removeHost")} remove={() => save(disconnectQuireAiHost(draft))}>{opened === "host" && <HostForm {...hostProps}/>}</ProviderRow>}
              {entries.map(entry => <ProviderRow key={entry.key} t={t} busy={busy} logo={entry.plugin?.logo}
                label={providerDisplayLabel(entry,locale)} status={providerRowStatus(entry,viaHost,checks.current.get(entry.key),t)}
                edit={() => show(entry.key)} description={t("removal",entry.profiles.length)}
                remove={() => save(removeProviderEntry(draft,entry))}>{opened === entry.key && <ProviderForm {...formProps}/>}</ProviderRow>)}
            </ul>
            {!adding ? <QuireButton block size="md" variant="outline" data-ai-provider-add leading={<QuireIcon name="plus"/>}
              disabled={busy} onClick={() => show("add")}>{t("addProvider")}</QuireButton> :
              <QuireFieldset legend={t("addProvider")} legendHidden>
                <QuireSegmented label={t("connection")} value={kind} size="sm" disabled={busy}
                  items={[...(plugins.length ? [{ value:"provider", label:t("provider") }] : []),
                    { value:"custom", label:t("custom") }, ...managed ? [] : [{ value:"host", label:t("host") }]]}
                  onValueChange={next => { if (next) { setKind(next); report(""); } }}/>
                {kind === "provider" && <QuireField label={t("provider")} width="100%">
                  <QuireSelect label={t("provider")} value={pluginId ?? null} items={providers} width="100%" data-ai-provider-preset
                    disabled={busy} leading={<ProviderLogo logo={plugin?.logo} label={plugin?.label ?? ""} size={18}/>}
                    renderItem={item => {
                      const provider = plugins.find(row => row.id === item.value);
                      return <span className="qk-ai-models-page__option">
                        <ProviderLogo logo={provider?.logo} label={item.label} size={16}/>{item.label}
                        {provider?.signIn && !managed && <span className="qk-ai-models-page__option-note">{t("signInAvailable")}</span>}
                      </span>;
                    }} onValueChange={value => { if (value) { setPlugin(value); report(""); } }}/>
                </QuireField>}
                {host ? <HostForm {...hostProps}/> : <ProviderForm key={kind + pluginId} {...formProps}/>}
              </QuireFieldset>}
            {!opened && error && <p role="alert">{error}</p>}
          </section>
        </QuireDialogContent>
      </QuireDialogRoot>
    </QuireIconProvider></QuireLocaleProvider>
  </QuireThemeProvider>;
}
