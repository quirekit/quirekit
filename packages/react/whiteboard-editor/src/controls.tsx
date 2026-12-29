import { createPortal } from "react-dom";
import {
  QuireDrawerRoot, QuireDrawerContent,
  QuireDialogRoot,
  QuireDialogContent,
  QuireButton, QuirePopconfirm,
  QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent,
  QuireTextarea,
  QuireCommandPalette,
  QuireImageCropper,
  QuireInput,
  QuireEmptyState,
  QuireSegmented,
  QuireIcon,
  QuireIconButton
} from "@quirekit/ui-react";
import { BoardToolbar } from "./toolbar";
import type { WhiteboardControl } from "@quirekit/whiteboard-editor/controls";

/** @param props - Component outlets owned by the active board. @returns Controls inheriting the editor's theme and locale. */
export function BoardControls(props: { controls: WhiteboardControl[] }) {
  return props.controls.map(control =>
    createPortal(
      control.kind === "toolbar" ? <BoardToolbar toolbar={control} /> : control.kind === "pageHint" ? (
        <QuireTooltipRoot triggerId={control.triggerId} defaultOpen placement="top">
          <QuireTooltipContent content={control.label} />
        </QuireTooltipRoot>
      ) : control.kind === "overview" ? (
        <QuireTooltipRoot placement="top">
          <QuireTooltipTrigger asChild>
            <QuireButton variant="ghost" size="lg" aria-label={control.label} aria-expanded="false"
              aria-description={control.name + " · " + control.count} onClick={event => control.execute(event.currentTarget)}>
              <span className="qk-board-page-caption"><QuireIcon name="layoutGrid" />
                <span className="qk-board-summary">{control.name}</span><span className="qk-board-count">{control.count}</span>
              </span>
            </QuireButton>
          </QuireTooltipTrigger>
          <QuireTooltipContent content={control.name} />
        </QuireTooltipRoot>
      ) : control.kind === "tool" || control.kind === "button" ? (
        <QuireTooltipRoot placement={control.kind === "tool" ? "right" : "bottom"}>
          <QuireTooltipTrigger asChild>
            {control.kind === "tool" ? <QuireIconButton variant="ghost" size="lg" role="radio" data-tool={control.tool}
              aria-checked={control.active()} label={control.label} onClick={control.execute}>
              {control.artwork ? <span className="qk-board-glyph" dangerouslySetInnerHTML={{__html:control.artwork}} /> : <QuireIcon name={control.icon} />}
            </QuireIconButton> : <QuireIconButton variant="ghost" aria-haspopup={control.menu ? "menu" : undefined}
              label={control.label} disabled={control.disabled} onClick={control.execute}><QuireIcon name={control.icon} /></QuireIconButton>}
          </QuireTooltipTrigger>
          {control.kind === "tool" ? <QuireTooltipContent content={control.hint} shortcut={[control.shortcut]} />
            : <QuireTooltipContent content={control.label} />}
        </QuireTooltipRoot>
      ) : control.kind === "remove" ? (
        <QuirePopconfirm title={control.title} danger confirmLabel={control.label} onConfirm={control.execute}>
          <QuireButton variant="ghost" color="danger" leading={<QuireIcon name="trash" />}>{control.label}</QuireButton>
        </QuirePopconfirm>
      ) : control.kind === "data" ? (
        <QuireTextarea defaultValue={control.value} aria-label={control.label} rows={7} width="100%" />
      ) : control.kind === "commands" ? (
        <QuireCommandPalette groups={control.groups} label={control.label} onSelect={item=>control.run(item.key)}/>
      ) : control.kind === "crop" ? (
        <QuireImageCropper alt={control.label} src={control.src} value={control.value} height={300}
          onChange={result => control.change(result.crop)} />
      ) : control.kind === "workshopFrame" ? (
        <QuireDrawerRoot open side="bottom" dragEnabled={false} restoreFocus={false} onOpenChange={open=>{if(!open)control.close();}}>
          <QuireDrawerContent title={control.label} size="large" headerActions={<div ref={control.header} className="qk-workshop-share-slot" />}>
            <div ref={control.body} />
          </QuireDrawerContent>
        </QuireDrawerRoot>
      ) : control.kind === "ballot" ? (
        <QuireButton variant="ghost" color="neutral" size="lg" aria-label={control.label}
          aria-pressed={control.chosen} onClick={control.execute} leading={<QuireIcon name={control.icon} />}
          trailing={<strong className="qk-vote-count">{control.count}</strong>}>
          <span className="qk-vote-label">{control.text}</span>
        </QuireButton>
      ) : control.kind === "search" ? (
        <QuireInput type="search" value={control.value} aria-label={control.label} placeholder={control.label} width="100%" onValueChange={control.change} />
      ) : control.kind === "field" ? (
        <QuireInput defaultValue={control.value} aria-label={control.label} placeholder={control.placeholder ?? ""} list={control.list} maxLength={control.limit} width="100%" />
      ) : control.kind === "action" ? (
        <QuireButton
          disabled={!!control.disabled} variant={control.primary ? "solid" : "ghost"}
          color={control.primary ? "primary" : "neutral"}
          size="lg"
          aria-label={control.label}
          leading={<QuireIcon name={control.icon} />}
          onClick={control.execute}
        >
          <span className="qk-board-library-label">{control.label}</span>
        </QuireButton>
      ) : control.kind === "reader" ? (
        <QuireDialogRoot
          open
          restoreFocus={false}
          onOpenChange={open => {
            if (!open) control.close();
          }}
        >
          <QuireDialogContent className="qk-whiteboard-overlay" size="max" title={control.label}>
            <div className="qk-board-note-text">{control.text}</div>
          </QuireDialogContent>
        </QuireDialogRoot>
      ) : control.kind === "illustration" ? (
        <QuireEmptyState illustrated scene="documents" size="sm" label={control.label} />
      ) : control.kind === "modes" ? (
        <QuireSegmented
          label={control.label}
          value={control.value}
          items={control.items}
          size="sm"
          onValueChange={value => control.commit(value ?? null)}
        />
      ) : null,
      control.target,
      control.key ?? control.label
    )
  );
}
