import { ShapeAppearance } from "./appearance";
import { useState } from "react";
import { QuireToolbar, QuireToolbarAction, QuireToolbarToggle, QuireToolbarField, QuireToolbarColorPickerDisclosure,
  QuireIcon, QuireColorPicker, QuireCombobox, QuireSelect } from "@quirekit/ui-react";
import type { WhiteboardControl } from "@quirekit/whiteboard-editor/controls";

/** @param props - Commands and fields for a single board toolbar. @returns Native toolbar with focus navigation and shortcut hints. */
export function BoardToolbar({ toolbar }: { toolbar: Extract<WhiteboardControl, { kind: "toolbar" }> }) {
  const [expanded,setExpanded] = useState("");
  return <QuireToolbar label={toolbar.label} variant="plain" align="start" overflow={toolbar.bindRow ? "scroll" : "visible"} preserveFocus>
    <div className="qk-board-format" ref={toolbar.bindRow}>
      {toolbar.items.map(entry => {
        const label = entry.label;
        if (entry.kind === "surface") return <ShapeAppearance key={label} entry={entry} />;
        if (entry.kind === "command" && entry.pressed !== undefined) return <QuireToolbarToggle key={label} label={label}
          pressed={entry.pressed} data-action={entry.action} disabled={!!entry.disabled} onActivate={entry.execute}>
          <QuireIcon name={entry.icon} />
        </QuireToolbarToggle>;
        if (entry.kind === "command") return <QuireToolbarAction key={label} label={label}
          {...entry.caption} disabled={!!entry.disabled} className={entry.className} data-action={entry.action} data-testid={entry.testId}
          {...entry.shortcut && { shortcut: entry.shortcut }} aria-haspopup={entry.menu ? "menu" : undefined} onActivate={entry.execute}>
          <QuireIcon name={entry.icon} />
        </QuireToolbarAction>;
        if (entry.kind === "color") return <QuireColorPicker key={label} label={label}
          value={entry.color === "transparent" ? "#ffffff" : entry.color} showAlpha={false}
          allowReset={!!entry.resetLabel} resetLabel={entry.resetLabel} resetActive={entry.color === "transparent"}
          onCommit={entry.commit} onReset={() => entry.commit("transparent")}
          boundTrigger={<QuireToolbarColorPickerDisclosure label={label}>
            <QuireIcon name={entry.icon} empty={entry.color === "transparent"} accentColor={entry.color} />
          </QuireToolbarColorPickerDisclosure>} />;
        if (entry.kind === "size") return <QuireToolbarField key={label} className="qk-board-size" expanded={expanded === label} label={label} width="var(--board-size-width,72px)">
          <QuireCombobox onOpenChange={open => {setExpanded(open ? label : ""); if(open) entry.opened?.();}} label={label} value={entry.value} items={entry.items} size="sm" width="100%" clearable={false}
            allowCustomValue showSearchIcon={false} placeholder="–" onValueChange={value => entry.commit(value ?? null)} />
        </QuireToolbarField>;
        const appearance = entry.kind === "appearance", brush = entry.kind === "brush";
        return <QuireToolbarField key={label} className={brush ? "qk-board-brush" : appearance ? "qk-board-note-design" : "qk-board-connector"}
          expanded={expanded === label} label={label} {...entry.width && { width: entry.width }}>
          <QuireSelect onOpenChange={open => setExpanded(open ? label : "")} label={label} value={entry.value ?? ""} items={entry.items} toolbarItem size="sm" width="100%"
            contentWidth={brush ? "180px" : appearance ? "158px" : "124px"} onValueChange={value => entry.commit(value ?? null)}
            {...brush && {
              leading: entry.value && <canvas className="qk-board-brush-sample" aria-hidden="true"
                ref={el => { if (el && entry.value) entry.sample?.(el, entry.value); }} />,
              renderItem: item => <span className="qk-board-paper-option"><canvas className="qk-board-brush-sample" aria-hidden="true"
                ref={el => { if (el) entry.sample?.(el, item.value); }} />{item.label}</span>
            }}
            {...appearance && {
              leading: <span className="qk-board-paper" data-paper={entry.value} />,
              renderItem: item => <span className="qk-board-paper-option"><span className="qk-board-paper" data-paper={item.value} aria-hidden="true" />{item.label}</span>
            }} />
        </QuireToolbarField>;
      })}
    </div>
  </QuireToolbar>;
}
