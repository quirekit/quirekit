import { resolveStorageText, type StorageField, type StorageFieldLink } from "@quirekit/storage";
import { storageMessages, storageErrorMessage, type ConnectionForm } from "@quirekit/storage/workspace";
import { QuireButton, QuireField, QuireIcon, QuireInput, QuireSelect, QuireSwitch } from "@quirekit/ui-react";
import type { PickerControls } from "../types";

/** @param props - Provider details URL and label. @returns A link isolated from the connection dialog. */
function HelpLink({link, locale}: {link: StorageFieldLink; locale: string}) {
  return <a className="storage-link" href={link.url} target="_blank" rel="noopener noreferrer">{resolveStorageText(link.label, locale)}</a>;
}

/** @param props - Live provider settings from the shared form model. @returns The plugin's fields and notices. */
export function ConnectionFields({form, workspace, locale, connectNotices, secretsNotice, locked, session, preferredLocations}: PickerControls & {form:ConnectionForm}) {
  const text = storageMessages(locale), plugin = form.plugin.value;
  const kinds = workspace.plugins.map(item => {
    const disabled = item.isAvailable?.() === false, name = resolveStorageText(item.name,locale);
    return {value:item.id, label:disabled ? name + " · " + text.unavailable : name, disabled};
  });
  const notice = connectNotices?.[plugin?.id ?? ""];
  const fields = form.fields.value;

  /** @param name - Active setting name. @param value - Input provided by a single field. */
  function update(name: string, value: unknown) {
    form.values.value = {...form.values.value, [name]:value};
  }

  /** @param field - Local access setting. Ignore cancellation and stale responses after switching providers. */
  async function chooseFolder(field: StorageField) {
    try {
      const picker = window as Window & {showDirectoryPicker?: (options:{mode:"readwrite"}) => Promise<FileSystemDirectoryHandle>};
      if (!picker.showDirectoryPicker) { session.failure.value = text.unavailable; return; }
      const folder = await picker.showDirectoryPicker({mode:"readwrite"});
      if (session.form.value === form && form.plugin.value === plugin) update(field.name, folder);
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      if (session.form.value === form && form.plugin.value === plugin) session.failure.value = storageErrorMessage(reason,locale);
    }
  }

  return <div className="storage-form qk-layout-panel">
    {preferredLocations && plugin?.description && <p className="storage-text">{resolveStorageText(plugin.description,locale)}</p>}
    {!preferredLocations && <QuireField label={text.kind} description={plugin?.description ? resolveStorageText(plugin.description,locale) : ""}>{({controlProps}) =>
      <QuireSelect {...controlProps} value={plugin?.id ?? ""} items={kinds} label={text.kind} placeholder={text.choosePlace}
        disabled={locked || !!form.record} onValueChange={value => { if (value) form.choose(value); }}/>}
    </QuireField>}
    {fields.map(field => {
      const label = resolveStorageText(field.label,locale), secret = field.type === "secret", name = field.name;
      const key = plugin?.id + ":" + name, value = form.values.value[name];
      const kept = secret && form.keepsSecrets;
      const description = [field.help && resolveStorageText(field.help,locale), kept && text.secretKept].filter(Boolean).join(locale.startsWith("zh") ? "" : " ");
      if (field.type === "boolean") return <QuireSwitch key={key} label={label} description={description} disabled={locked}
        checked={value === true} onCheckedChange={checked => update(name,checked)}/>;
      return <QuireField key={key} label={label} description={description} required={!!field.required && !kept}
        disabled={locked} meta={field.link && <HelpLink link={field.link} locale={locale}/>}>{({controlProps}) => {
        if (field.type === "select") return <QuireSelect {...controlProps} label={label} value={String(value ?? "")}
          items={(field.options ?? []).map(item => ({value:item.value, label:resolveStorageText(item.label,locale)}))}
          onValueChange={next => update(name,next)}/>;
        if (field.type === "directory") return <QuireButton id={controlProps.id} variant="outline" block disabled={locked}
          onClick={() => void chooseFolder(field)} leading={<QuireIcon name="folder"/>}>
          {(value as FileSystemDirectoryHandle | undefined)?.name ?? text.chooseFolder}
        </QuireButton>;
        if (secret) return <QuireInput {...controlProps} type="password" autoComplete={field.autocomplete ?? "off"}
          value={form.secrets.value[name] ?? ""} onValueChange={next => {form.secrets.value = {...form.secrets.value,[name]:next};}}/>;
        return <QuireInput {...controlProps} type={field.type === "url" ? "url" : "text"} autoComplete={field.autocomplete ?? "off"}
          spellCheck={false} placeholder={field.placeholder ?? ""} value={String(value ?? "")} onValueChange={next => update(name,next)}/>;
      }}</QuireField>;
    })}
    {plugin && <QuireField label={text.label} disabled={locked}>{({controlProps}) =>
      <QuireInput {...controlProps} value={form.label.value} onValueChange={value => {form.label.value=value;}}
        placeholder={form.suggestion.value} autoComplete="off"/>}
    </QuireField>}
    {secretsNotice && fields.some(field => field.type === "secret") &&
      <p className="qk-layout-note">{resolveStorageText(secretsNotice,locale)}</p>}
    {notice && <p className="qk-layout-note">{resolveStorageText(notice.text,locale)} {notice.link && <HelpLink link={notice.link} locale={locale}/>}</p>}
  </div>;
}
