import { memo, useSyncExternalStore } from "react";
import { QuireButton, QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import { blockContainerLabels, type BlockContainerEntry, type BlockContainerTarget } from "@quirekit/block-editor/controls";
import { useBlockCopy } from "../workspace/copy";
import type { BlockContainerHost } from "./types";

/** @param props - A retained header and its shared command owner. @returns Only controls outside the editable body. */
export const ContainerControls = memo(function ContainerControls({entry, host}: {entry: BlockContainerEntry; host: BlockContainerHost}) {
  const {surface,subscribe} = entry;
  const state = useSyncExternalStore(subscribe, surface.snapshot, surface.snapshot);
  const t = useBlockCopy();
  /** @param mode - Resolve the live location after moves and history changes. */
  function open(mode: BlockContainerTarget["mode"]): void {
    const position = surface.position();
    if (position !== undefined) host.open(position,mode);
  }
  return <>
    {state.kind === "details" && <QuireIconButton size="sm" variant="ghost" aria-expanded={state.expanded}
      label={t("{action}：{title}",{action:t(state.expanded ? "收起" : "展开"), title:state.title || t("详细内容")})}
      onPointerDown={event => event.preventDefault()} onClick={surface.toggle}>
      <QuireIcon name={state.expanded ? "chevronDown" : "chevronRight"}/>
    </QuireIconButton>}
    {state.kind !== "highlight" ? <span className="qk-block-container__title">{state.title || t(blockContainerLabels[state.kind])}</span>
      : state.editable ? <QuireButton variant="ghost" size="xs" className="qk-prose-highlight-icon" aria-label={t("更换高亮块表情")}
        onPointerDown={event => event.preventDefault()} onClick={() => open("emoji")}>{state.emoji || "＋"}</QuireButton>
      : <span className="qk-prose-highlight-icon" aria-hidden="true">{state.emoji}</span>}
    {state.editable && <QuireIconButton size="xs" variant="ghost" label={t("容器设置")} className="qk-block-container__settings"
      onPointerDown={event => event.preventDefault()} onClick={() => open("settings")}><QuireIcon name="slidersHorizontal"/></QuireIconButton>}
  </>;
});
