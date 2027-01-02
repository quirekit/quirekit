import type { ReactNode } from "react";
import { blockBrand, blockLanguageMenu, blockModeControl, blockViewMenu, localizeBlockEntries } from "@quirekit/block-editor/controls";
import { QuireIcon, QuireIconButton, QuireMenu, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui-react";
import { EditorUIHostSlot } from "@quirekit/editor-ui-react";
import { BlockFiles } from "./files";
import { useBlockCopy } from "./copy";
import type { BlockHeaderProps } from "./types";

/** @param props - Session controls and view settings. @returns Native product menu, branding and view actions. */
export function BlockHeader(props: BlockHeaderProps & {
  wide: boolean; focused: boolean; dark: boolean; reveal: ReactNode; end: ReactNode;
  toggleScheme: () => void; toggleEditing: () => void; changeView: (key: string) => void;
}) {
  const {title, editable, instance, dark, reveal, end, embedding} = props;
  const t = useBlockCopy();
  const locale = instance.locale;
  const mode = blockModeControl(locale,editable);
  return <header className="qk-block-editor__header" data-embedded={embedding.embedded || undefined}>
    <div className="qk-block-editor__identity">
      <BlockFiles {...props}/>
      {reveal}
      {!embedding.embedded && <><span className="qk-block-editor__brand" aria-hidden="true"><svg viewBox={blockBrand.viewBox} focusable="false">
        <path d={blockBrand.text} fill="none" stroke="currentColor" strokeWidth=".65" strokeLinecap="round"/>
        <path d={blockBrand.outline} fill="none" stroke="currentColor" strokeWidth="1.4"/>
        <path d={blockBrand.nib} fill="currentColor"/>
      </svg></span>
      <span className="qk-block-editor__product">QuireKit <span>Block</span></span>
      <span className="qk-block-editor__header-divider">/</span>
      <span className="qk-block-editor__filename">{title || t("未命名文档")}</span></>}
      {embedding.start && <EditorUIHostSlot mount={embedding.start}/>}
    </div>
    <div className="qk-block-editor__actions">
      {!embedding.embedded && <QuireIconButton variant="ghost" label={t(dark ? "切换浅色" : "切换深色")} onClick={props.toggleScheme}>
        <QuireIcon name={dark ? "sun" : "moon"}/>
      </QuireIconButton>}
      <QuireTooltipRoot placement="bottom">
        <QuireTooltipTrigger asChild>
          <QuireIconButton label={mode.label} size="sm" variant="ghost" onClick={props.toggleEditing}>
            <QuireIcon name={mode.icon}/>
          </QuireIconButton>
        </QuireTooltipTrigger>
        <QuireTooltipContent content={mode.tooltip}/>
      </QuireTooltipRoot>
      <QuireMenu ariaLabel={t("文档视图")} items={localizeBlockEntries(locale,blockViewMenu(props.wide,props.focused))}
        onSelect={props.changeView} trigger={<QuireIconButton label={t("文档视图")} variant="ghost"><QuireIcon name="slidersHorizontal"/></QuireIconButton>}/>
      {end}
      {!embedding.embedded && <QuireMenu ariaLabel={t("界面语言")} items={blockLanguageMenu(locale)} onSelect={value => instance.setLocale(value === "en" ? "en" : "zh-CN")}
        trigger={<QuireIconButton label={t("界面语言")} variant="ghost"><QuireIcon name="languages"/></QuireIconButton>}/>}
      {embedding.end && <EditorUIHostSlot mount={embedding.end}/>}
    </div>
  </header>;
}
