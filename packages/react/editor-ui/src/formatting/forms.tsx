import { useId } from "react";
import { QuireButton, QuireField, QuireInput, QuireSegmented, QuireSelect, QuireTextarea, useQuireKitLocale } from "@quirekit/ui-react";
import { projectLinkFields, projectLinkTargets } from "@quirekit/editor-ui/formatting";
import type { EditorLinkFormProps, EditorUIDocumentPropertiesProps } from "./types";

/** @param props - Controlled product properties. @returns A common draft form for metadata. */
export function EditorUIDocumentProperties<Key extends string>(props: EditorUIDocumentPropertiesProps<Key>) {
  return <form data-document-properties className={["qk-editor-properties",props.className].filter(Boolean).join(" ")} onSubmit={event => {
    event.preventDefault();
    if (props.canApply && !props.readOnly) props.onApply();
  }}>
    {props.hint && <p className="qk-layout-note">{props.hint}</p>}
    {props.fields.map(({ name, label, rows, placeholder }) => {
      const input = { value: props.draft[name], placeholder: placeholder ?? "", readOnly: props.readOnly,
        onValueChange: (value: string) => props.onChange(name, value) };
      return <QuireField key={name} label={label} width="100%">{({ controlProps }) => rows
        ? <QuireTextarea {...controlProps} {...input} rows={rows} width="100%" resize="vertical" size="sm"/>
        : <QuireInput {...controlProps} {...input} width="100%" size="sm"/>}</QuireField>;
    })}
    {props.notice && <p role="status" className="qk-editor-properties__notice">{props.notice}</p>}
    <div className="qk-editor-form-actions">
      <QuireButton type="button" variant="outline" disabled={!props.canReset} onClick={props.onReset}>{props.resetLabel}</QuireButton>
      <QuireButton type="submit" variant="solid" color="primary" disabled={!props.canApply || props.readOnly}>{props.applyLabel}</QuireButton>
    </div>
    {props.note && <p className="qk-layout-note">{props.note}</p>}
  </form>;
}

/** @param props - Link draft and supported targets. @returns Internal navigation and external URL inputs. */
export function EditorLinkForm(props: EditorLinkFormProps) {
  const { value, headings, bookmarks, popupAttributes, disabled, onChange, onSubmit } = props;
  const provider = useQuireKitLocale();
  const locale = props.locale ?? (provider.startsWith("en") ? "en" : "zh-CN");
  const id = useId();
  const prefix = props.idPrefix ?? id;
  const { modes, documents } = projectLinkTargets(locale, headings, disabled);
  const fields = projectLinkFields(locale, bookmarks, props.bookmarkLabels);
  const internal = value.mode === "document";
  const options = internal ? documents : fields.options;
  const selected = internal ? value.document ?? "top" : value.bookmark ?? "";
  const valid = value.mode === "external" ? !!value.href.trim() && !props.addressInvalid : options.some(item => item.value === selected);
  /** @param patch Preserve inactive target drafts while switching modes. */
  function update(patch: Partial<typeof value>) {
    if (!disabled) onChange({ ...value, ...patch });
  }
  const fieldsView = (
    <div className="qk-editor-link-form qk-layout-panel">
      {props.showText !== false && <>
        <label htmlFor={prefix + "-display-text"}>{fields.text}</label>
        <QuireInput id={prefix + "-display-text"} width="100%" type="text" data-field="link-display-text" clearable
          disabled={!!disabled} readOnly={!!props.textReadOnly} maxLength={props.textMaxLength} placeholder={fields.textHint}
          value={value.text} onValueChange={text => { if (!props.textReadOnly) update({ text }); }}/>
      </>}
      {props.feedback}
      <QuireSegmented equal {...props.modeClass && { className: props.modeClass }} items={modes} value={value.mode}
        label={fields.mode} onValueChange={mode => {
          const target = modes.find(entry => entry.value === mode);
          if (target) update({ mode: target.value });
        }}/>
      {value.mode === "external" ? <>
        <label htmlFor={prefix + "-address"}>{fields.address}</label>
        <QuireInput id={prefix + "-address"} width="100%" type="text" data-field="link-address" clearable
          disabled={!!disabled} invalid={!!props.addressInvalid} placeholder={fields.addressHint}
          value={value.href} onValueChange={href => update({ href })}/>
        {props.addressInvalid && <p className="qk-editor-link-form__error" role="alert">{fields.error}</p>}
      </> : <QuireSelect width="100%" data-field={internal ? props.documentField ?? "link-document" : "link-bookmark"}
        contentProps={{ lang: locale, ...popupAttributes }} label={internal ? fields.document : fields.bookmark}
        items={options} value={selected} disabled={!!disabled || !options.length} {...!internal && { placeholder: fields.bookmarkHint }}
        onValueChange={next => update(internal ? { document: next || "top" } : { bookmark: next || null })}/>}
    </div>
  );
  if (!onSubmit) return fieldsView;
  return <form onSubmit={event => { event.preventDefault(); if (!disabled && valid) onSubmit(value); }}>
    {fieldsView}
    <QuireButton type="submit" variant="solid" color="primary" disabled={!valid || disabled}>{locale === "en" ? "Apply" : "应用"}</QuireButton>
  </form>;
}
