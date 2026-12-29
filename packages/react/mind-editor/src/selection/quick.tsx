import {useLayoutEffect, useMemo, useRef} from "react";
import {QuireButton, QuirePresetGallery, type QuireKitToolbarRendererScope} from "@quirekit/ui-react";
import {mindEditorAppearance, mindQuickChoices, mindEditorShapePath} from "@quirekit/mind-editor/controls";
import { useMindFormatting } from "./formatting";
import type {MindControls} from "../types";

/** @param props - Selection and the toolbar's disclosure owner. @returns Reusable quick looks and outlines for the active topics. */
export function Quick({scope}:{scope:QuireKitToolbarRendererScope}) {
  const props = scope.context as MindControls;
  const {engine,state,theme,t,run} = props;
  const {styles,outlines,styleFor,shapeFor,activeStyle} = useMemo(() => mindQuickChoices(mindEditorAppearance(theme),t),[theme,t]);
  const current = useMindFormatting(props);
  const selected = useRef<string | undefined>(undefined);
  // Formatting reselects topics while the engine is busy. Wait for a stable
  // selection before deciding whether this picker still owns its target.
  useLayoutEffect(() => {
    if (state.busy) return;
    const ids = engine.getSelectedTopicIds().join("\n");
    if (selected.current !== undefined && ids !== selected.current) scope.setExpanded(false);
    selected.current = ids;
  },[engine,state.busy,state.selectionVersion,scope]);
  return <section className="qk-mind-quick-style" aria-label={t("formatTopic")}>
    <QuirePresetGallery label={t("quickStyles")} items={styles} disabled={scope.disabled}
      value={activeStyle(current)} maxColumns={3} minItemWidth="64px"
      onSelect={value => run(editor => editor.format(styleFor(value).patch))}
      renderPreview={({item}) => {
        const {fill,color,border} = styleFor(item.value).preview;
        return <span className="qk-mind-quick-style__chip" style={{background:fill,color,borderColor:border ?? "transparent"}}>{t("topicSample")}</span>;
      }}/>
    <QuirePresetGallery label={t("shape")} items={outlines} value={current.shape ?? "default"} disabled={scope.disabled}
      presentation="icons" maxColumns={5} onSelect={value => run(editor => editor.format({shape:shapeFor(value).shape ?? null}))}
      renderPreview={({item}) => <svg viewBox="0 0 28 18" width="28" height="18" aria-hidden="true" fill="none" stroke="currentColor"
        strokeWidth="1.5" strokeLinejoin="round" strokeDasharray={item.value === "default" ? "3 2" : undefined}>
        <path d={mindEditorShapePath(shapeFor(item.value))}/>
      </svg>}/>
    <QuireButton size="sm" variant="ghost" color="neutral" className="qk-mind-quick-style__more" disabled={scope.disabled}
      onClick={() => {scope.execute("panel");scope.setExpanded(false);}}>{t("moreFormat")}</QuireButton>
  </section>;
}
