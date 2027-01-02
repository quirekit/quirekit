import { type RefObject, useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import type { MindMapDetailsPatch } from "@quirekit/mind-map";
import { applyMindTopicImage, focusMindTopicField, mindTopicFields, openMindTopicLink, parseMindProperties, mindTopicKinds, mindTopicKindChoice, mindTopicLabels,
  mindTopicReferences, mindTopicImageSizes, mindTopicImageSize, mindLabelColorPatch } from "@quirekit/mind-editor/controls";
import { QuireButton, QuireCollapsible, QuireCombobox, QuireField, QuireInput, QuireSelect,
  QuireTagsInput, QuireTextarea } from "@quirekit/ui-react";
import { LabelColor } from "./label-color";
import { useMindPanelFeedback } from "./feedback";
import type { MindPanelProps } from "../types";

/** @param props - One selected topic and the field requested from the toolbar.
 * @returns A content form backed by the active map's recoverable drafts. */
export function Details({engine,state,t,request,options,revision,locale,openedImage}:
  MindPanelProps & { /** File request already admitted by the active panel. */ openedImage: RefObject<MindPanelProps["request"]> }) {
  const id = state.selectedId!, {readOnly, composing} = state;
  const disabled = readOnly || composing;
  const [draft, refresh] = useReducer(value => value + 1,0);
  const [source,setSource] = useState<ReturnType<typeof engine.getDetails>>(null);
  const [outline,setOutline] = useState<ReturnType<typeof engine.getOutline>>([]);
  const [colors,setColors] = useState<ReturnType<typeof engine.getLabelColors>>({});
  const [uploading,setUploading] = useState(false);
  const details = useMemo(() => mindTopicFields(source,engine.drafts.readDetails(id)),[engine,source,draft,id]);
  const {kind,labels,reference} = details;
  const image = source?.image;
  const [kindError,setError] = useState("");
  const [advanced,open] = useState<boolean>();
  useLayoutEffect(() => {
    if (state.busy || state.composing) return;
    setSource(engine.getDetails());
    setColors(engine.getLabelColors());
    setOutline(engine.getOutline());
    refresh();
  }, [engine,revision,state.busy,state.composing,state.selectionVersion]);
  // Keep raw line breaks while editing properties. The canonical draft only holds parsed key/value pairs.
  const [text,edit] = useState<string>();
  const properties = text ?? details.properties;
  const {topicKinds, labelSuggestions, allowCustomKinds = true} = options;
  const kinds = useMemo(() => mindTopicKinds(outline,kind,topicKinds,t),[outline,kind,topicKinds,t]);
  const references = useMemo(() => mindTopicReferences(outline,id,reference,t),[outline,id,reference,t]);
  const suggestions = mindTopicLabels(labelSuggestions,labels);
  const {root,execute,feedback} = useMindPanelFeedback(locale,t);
  const file = useRef<HTMLInputElement>(null), imageButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!request || request.topicId !== id || disabled || !root.current) return;
    if (request.field === "image") {
      if (openedImage.current === request) return;
      openedImage.current = request;
    }
    return focusMindTopicField(request,root.current,file.current,() => open(true));
  },[request,id,disabled,openedImage]);
  /** @param target - Mounted file chooser. @returns Completion of the current upload only. */
  async function upload(target: HTMLInputElement): Promise<void> {
    const choice = target.files?.[0];
    target.value = "";
    if (!choice || disabled || uploading) return;
    setUploading(true);
    await execute(() => applyMindTopicImage(engine,choice,target,() => file.current === target),imageButton.current);
    if (file.current === target) setUploading(false);
  }
  /** @param patch - Changed fields only. @param immediate - Commit complete choices together with the pending fields. */
  function stage(patch:MindMapDetailsPatch,immediate = false) {
    if (disabled) return;
    engine.drafts.details([id],patch);
    refresh();
    if (immediate) void execute(() => engine.drafts.settled());
  }
  /** @param value - A chosen or typed kind, or empty to clear the field. */
  function chooseKind(value: string | undefined) {
    const next = mindTopicKindChoice(value,kinds,allowCustomKinds);
    setError(next.error ? t(next.error) : "");
    if (!next.error) stage({kind:next.kind || null},true);
  }
  return <div className="qk-mind-editor__formatting-fields" ref={root}>
    <QuireField label={t("topicLink")}>{({controlProps}) =>
      <QuireInput {...controlProps} value={details.link ?? ""} data-mind-field="link" width="100%" placeholder={t("linkPlaceholder")}
        readOnly={readOnly} disabled={composing} onValueChange={link => stage({link:link || null})}/>}</QuireField>
    <QuireButton size="sm" variant="ghost" disabled={!details.link || composing}
      onClick={event => {
        const target = event.currentTarget;
        void execute(() => openMindTopicLink(target.ownerDocument,details.link),target);
      }}>{t("openLink")}</QuireButton>
    <QuireField label={t("topicNote")}>{({controlProps}) =>
      <QuireTextarea {...controlProps} value={details.note ?? ""} data-mind-field="note" width="100%" placeholder={t("addNote")}
        rows={5} maxLength={10000} readOnly={readOnly} disabled={composing} onValueChange={note => stage({note:note || null})}/>}</QuireField>
    <QuireTagsInput data-mind-field="labels" label={t("topicLabels")} description={t("labelsHelp")} value={labels}
      onValueChange={items => stage({labels:items.length ? items : null},true)} max={20} maxLength={64} delimiter={/[,，、]/u}
      blurBehavior="add" readOnly={readOnly} disabled={composing}
      renderItemStart={({value}) => <LabelColor label={value} color={colors[value]} disabled={disabled} t={t}
        onPick={choice => void execute(() => engine.setLabelColors(mindLabelColorPatch(value,choice)))}/>}/>
    {!!suggestions.length && !readOnly && <div className="qk-mind-editor__label-suggestions" aria-label={t("labelSuggestions")} role="group">
      {suggestions.map(label => <QuireButton key={label} size="xs" variant="soft" disabled={composing || labels.length >= 20}
        onClick={() => stage({labels:[...labels,label]},true)}>{label}</QuireButton>)}
    </div>}
    <QuireCollapsible open={advanced ?? details.advanced} onOpenChange={open} className="qk-mind-editor__detail-advanced"
      title={t("advancedDetails")} description={t("advancedHelp")} variant="plain" size="sm">
      <div className="qk-mind-editor__detail-advanced-fields">
        <div className="qk-mind-editor__detail-choice" data-mind-field="kind">
          <span aria-hidden="true">{t("topicKind")}</span>
          <QuireCombobox label={t("topicKind")} items={kinds} value={kind || null} placeholder={t("kindPlaceholder")}
            allowCustomValue={allowCustomKinds} showSearchIcon={false} invalid={!!kindError} readOnly={readOnly}
            disabled={composing} width="100%" onValueChange={chooseKind}/>
          <p className={"qk-mind-editor__outline-note" + (kindError ? " qk-mind-editor__field-error" : "")} role={kindError ? "alert" : undefined}>
            {kindError || t(allowCustomKinds ? "kindHelp" : "kindHelpFixed")}
          </p>
        </div>
        <div className="qk-mind-editor__detail-choice">
          <span aria-hidden="true">{t("topicRef")}</span>
          <QuireSelect data-mind-field="ref" label={t("topicRef")} items={references} value={reference} width="100%" disabled={disabled}
            onValueChange={value => stage({ref:!value || value === "none" ? null : value},true)}/>
          <p className="qk-mind-editor__outline-note">{t("refHelp")}</p>
        </div>
        <QuireField label={t("topicProps")} description={t("propsHelp")}>{({controlProps}) =>
          <QuireTextarea {...controlProps} value={properties} data-mind-field="props" width="100%" placeholder={t("propsPlaceholder")}
            rows={4} readOnly={readOnly} disabled={composing} onBlur={() => edit(undefined)}
            onValueChange={value => {edit(value);stage({props:parseMindProperties(value)});}}/>}</QuireField>
      </div>
    </QuireCollapsible>
    <QuireButton size="sm" disabled={disabled} onClick={event => void execute(() => engine.drafts.settled(),event.currentTarget)}>{t("applyDetails")}</QuireButton>
    {image && <>
      <img src={image.dataUrl} alt={image.alt} className="qk-mind-editor__topic-image"/>
      <div className="qk-mind-editor__detail-choice"><span aria-hidden="true">{t("imageWidth")}</span>
        <QuireSelect label={t("imageWidth")} items={mindTopicImageSizes(image)} value={String(image.width)} width="100%"
          disabled={disabled} onValueChange={value => {
            const patch = mindTopicImageSize(image,value);
            if (patch) void execute(() => engine.setDetails(patch,[id]));
          }}/>
      </div>
    </>}
    <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={event => void upload(event.currentTarget)}/>
    <QuireButton ref={imageButton} size="sm" variant="outline" disabled={disabled || uploading} onClick={() => file.current?.click()}>{t(uploading ? "readingImage" : image ? "replaceImage" : "addImage")}</QuireButton>
    {image && <QuireButton size="sm" variant="ghost" disabled={disabled} onClick={event => void execute(() => engine.setDetails({image:null},[id]),event.currentTarget)}>{t("removeImage")}</QuireButton>}
    {feedback}
  </div>;
}
