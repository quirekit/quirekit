import { useMemo, useRef, useState } from "react";
import { QuireButton, QuireField, QuireInput, QuireSelect, QuireToggleGroup, useQuireKitLocale } from "@quirekit/ui-react";
import { blockContainerDraft, blockContainerForm, type BlockContainerDraft, type BlockContainerTarget } from "@quirekit/block-editor/controls";
import { useBlockCopy } from "../workspace/copy";
import type { BlockContainerHost } from "./types";

/** @param props - Opening node identity and document-local controls. @returns A temporary style draft, committed in one step. */
export function ContainerForm({target,host}: {target:BlockContainerTarget; host:BlockContainerHost}) {
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const options = useMemo(() => blockContainerForm(locale), [locale]);
  const [value, setValue] = useState(() => blockContainerDraft(target));
  const composing = useRef(false);
  return <form className="qk-block-container-form" onSubmit={event => { event.preventDefault(); if (!composing.current) host.apply(value); }}
    onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }}
    onKeyDownCapture={event => { if (event.key === "Enter" && (event.nativeEvent.isComposing || composing.current)) event.preventDefault(); }}>
    <QuireField label={t("块样式")}><QuireSelect width="100%" label={t("块样式")} value={value.kind} items={options.kinds}
      onValueChange={kind => { if (kind) setValue({...value,kind:kind as BlockContainerDraft["kind"]}); }}/></QuireField>
    {value.kind !== "highlight"
      ? <QuireField label={t("标题")}><QuireInput width="100%" value={value.title} maxLength={240} autoFocus placeholder={options.placeholder(value.kind)}
        onValueChange={title => setValue({...value,title})}/></QuireField>
      : <>
        <p className="qk-type-helper">{t("背景色")}</p>
        <QuireToggleGroup label={t("背景色")} items={options.backgrounds} value={[value.color]} deselectable={false} columns={6} size="sm"
          onValueChange={([color]) => { if (color) setValue({...value,color:color as BlockContainerDraft["color"]}); }}
          renderItem={item => <span className="qk-prose-highlight-swatch qk-block-container-swatch" data-qk-prose-highlight={item.value}/>}/>
        <p className="qk-type-helper">{t("文字颜色")}</p>
        <QuireToggleGroup label={t("文字颜色")} items={options.inks} value={[value.textColor ?? "default"]} deselectable={false} columns={7} size="sm"
          onValueChange={([ink]) => { if (ink) setValue({...value,textColor:ink === "default" ? null : ink as BlockContainerDraft["textColor"]}); }}
          renderItem={item => <span className="qk-prose-highlight-swatch" data-qk-prose-highlight-text={item.value === "default" ? undefined : item.value}>A</span>}/>
      </>}
    <div className="qk-block-container-form__actions">
      <QuireButton variant="ghost" onClick={() => host.dissolve()}>{t("移出容器")}</QuireButton>
      <QuireButton variant="ghost" onClick={() => host.dissolve(true)}>{t("删除块")}</QuireButton>
      <QuireButton variant="ghost" onClick={() => host.close(true)}>{t("取消")}</QuireButton>
      <QuireButton variant="solid" color="primary" type="submit">{t("确认")}</QuireButton>
    </div>
  </form>;
}
