import { useLayoutEffect, useRef, useState } from "react";
import { editorFontHubText, fontSettingInput, missingFontSettings } from "@quirekit/editor-ui/controls";
import { QuireButton, QuireCard, QuireField, QuireInput, QuirePopconfirm, QuireTypography } from "@quirekit/ui-react";
import { Connection, ConnectionDraft } from "./connection";
import type { EditorFontFamily, EditorFontLabel, EditorFontLibrary, EditorFontSource } from "./types";

/** @param label - Source metadata. @param zh - Language of the current session. @returns Localized label. */
export function sourceLabel(label: EditorFontLabel | undefined, zh: boolean): string {
  return typeof label === "string" ? label : label?.[zh ? "zh-CN" : "en"] ?? "";
}

/** @param props - One catalog and its actions. @returns A compact source summary. */
function SourcePanel<F extends EditorFontFamily>({ source, library, zh, browse, configure }: {
  source: EditorFontSource; library: EditorFontLibrary<F>; zh: boolean; browse: () => void; configure: () => void;
}) {
  return <QuireCard variant="outline" density="compact" description={source.descriptorUrl ?? sourceLabel(source.description,zh)}
    title={<QuireTypography variant="control">{sourceLabel(source.label,zh)}</QuireTypography>}
    trailing={<div className="qk-font-hub__row-actions">
      {source.kind === "custom" && library.removeCustomSource && <QuirePopconfirm danger
        title={editorFontHubText(zh,"confirmRemoveSource")} description={editorFontHubText(zh,"removeSourceNotice")}
        confirmLabel={editorFontHubText(zh,"removeFont")} confirmAction={() => library.removeCustomSource?.(source.id)}>
        <QuireButton variant="ghost" size="sm" color="danger">{editorFontHubText(zh,"removeFontSource")}</QuireButton>
      </QuirePopconfirm>}
      {source.kind !== "custom" && library.configureSource && !!source.settingFields?.length && <QuireButton size="sm" variant="ghost"
        data-font-source-settings={source.id} onClick={configure}>{editorFontHubText(zh,"sourceSettings")}</QuireButton>}
      <QuireButton variant="outline" size="sm" onClick={browse}>{editorFontHubText(zh,"browseFonts")}</QuireButton>
    </div>}/>;
}

/** @param props - A fresh persisted draft per opening, independent of the catalog being browsed. @returns Settings with explicit commit. */
function SourceSettings<F extends EditorFontFamily>({ source, library, zh, close }: {
  source: EditorFontSource; library: EditorFontLibrary<F>; zh: boolean; close: () => void;
}) {
  const [settings, update] = useState(() => ({ ...library.getSourceSettings?.(source.id) }));
  const [invalid, mark] = useState<string[]>([]);
  const [error, report] = useState("");
  const text = editorFontHubText.bind(null,zh);
  const fields = source.settingFields ?? [];
  /** Save only the selected source and keep rejected drafts available for correction. */
  function save(): void {
    const missing = missingFontSettings(fields,settings);
    mark(missing);
    if (missing.length || !library.configureSource) return;
    try {
      library.configureSource(source.id,settings);
      close();
    } catch (reason) {
      report(reason instanceof Error ? reason.message : String(reason));
    }
  }
  return <form className="qk-font-hub__source-form" tabIndex={-1} aria-label={text("configureFontSource")}
    onSubmit={event => { event.preventDefault(); save(); }}>
    <QuireTypography variant="control">{text("configureFontSource")} · {sourceLabel(source.label,zh)}</QuireTypography>
    <QuireTypography variant="helper">{text("sourceLocalNotice")}</QuireTypography>
    <div className="qk-font-hub__settings-grid">
      {fields.map(field => <QuireField key={field.key} label={sourceLabel(field.label,zh)} width="100%"
        required={!!field.required} invalid={invalid.includes(field.key)} errorText={text("fontSettingRequired")}>
        {({ controlProps }) => <QuireInput {...controlProps} {...fontSettingInput(source.id,field)} autoComplete="off" spellCheck={false}
          className={field.secret ? "qk-font-hub__setting-input--secret" : ""} size="sm" width="100%"
          value={settings[field.key] ?? ""} placeholder={sourceLabel(field.placeholder,zh)}
          onValueChange={value => {
            update({ ...settings,[field.key]:value });
            mark(keys => keys.filter(key => key !== field.key));
            report("");
          }}/>}
      </QuireField>)}
    </div>
    {error && <div role="alert">{error}</div>}
    <div className="qk-font-hub__form-actions">
      <QuireButton type="button" variant="text" onClick={close}>{text("cancel")}</QuireButton>
      <QuireButton type="submit" color="primary" variant="solid" size="sm">{text("saveSourceSettings")}</QuireButton>
    </div>
  </form>;
}

/** @param props - Management tab and its current draft. @returns One list or one inline form. */
export function Sources<F extends EditorFontFamily>({ library, zh, editing, edit, browse }: {
  library: EditorFontLibrary<F>; zh: boolean; editing: { id?: string } | undefined;
  edit: (value?: { id?: string }) => void; browse: (id: string) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef(editing);
  const selected = editing?.id && library.sources.find(item => item.id === editing.id);
  useLayoutEffect(() => {
    const previous = last.current;
    last.current = editing;
    const selector = editing ? "form" : previous?.id ? `[data-font-source-settings="${CSS.escape(previous.id)}"]`
      : previous ? "[data-font-source-add]" : undefined;
    if (selector) panel.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [editing]);
  /** @param source - Available font provider. @returns Its settings and catalog entry points. */
  function row(source: EditorFontSource) {
    return <SourcePanel key={source.id} library={library} source={source} zh={zh}
      configure={() => edit({id:source.id})} browse={() => browse(source.id)}/>;
  }
  return <div ref={panel} className="qk-font-hub__sources" onKeyDown={event => {
    // The outer surface already prevents dismissal while a draft is open.
    if (editing && event.key === "Escape" && !event.nativeEvent.isComposing
      && !panel.current?.querySelector('[aria-expanded="true"]')) {
      event.stopPropagation();
      event.preventDefault();
      edit();
    }
  }}>
    {selected ? <SourceSettings key={selected.id} source={selected} library={library} zh={zh} close={() => edit()}/>
      : editing && !editing.id ? <ConnectionDraft library={library} zh={zh} close={() => edit()}/> : <>
        <Connection library={library} zh={zh} add={() => edit({})}>
          {library.sources.filter(item => item.kind === "custom").map(row)}
        </Connection>
        <div className="qk-font-hub__source-list">{library.sources.filter(item => item.kind !== "custom").map(row)}</div>
        {!library.sources.length && <span role="status">{editorFontHubText(zh,"noFontSources")}</span>}
      </>}
  </div>;
}
