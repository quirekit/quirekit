import { useState } from "react";
import {
  QuireButton,
  QuireIcon,
  QuirePopoverAnchor,
  QuirePopoverContent,
  QuirePopoverRoot,
  QuirePopoverTrigger,
  QuireSelect,
  QuireSegmented,
  QuireSlider,
  QuireToolbarDisclosure,
  QuireTooltipContent,
  QuireTooltipRoot,
  QuireTooltipTrigger
} from "@quirekit/ui-react";
import type { WhiteboardControl } from "@quirekit/whiteboard-editor/controls";

/** @param props - Selected objects' shared style properties. @returns Native segmented controls in a toolbar disclosure. */
export function ShapeAppearance({
  entry
}: {
  entry: Extract<Extract<WhiteboardControl, { kind: "toolbar" }>["items"][number], { kind: "surface" }>;
}) {
  const [open, setOpen] = useState(false);
  const [property, choose] = useState("");
  const active = entry.groups.find((row) => row.key === property);
  /** @param next - New inspector visibility. */
  function change(next: boolean): void {
    choose(next && entry.compact() ? entry.groups[0]!.key : "");
    setOpen(next);
  }
  return (
    <QuirePopoverRoot open={open} onOpenChange={change} placement={active ? "top" : entry.groups[0]?.key === "penOnly" ? "bottom" : "left-start"}>
      <QuirePopoverAnchor>
        <span className="qk-board-style-anchor" />
      </QuirePopoverAnchor>
      <QuirePopoverTrigger asChild>
        <QuireToolbarDisclosure
          label={entry.label}
          expanded={open}
          onExpandedChange={change}
          toggleOnClick={false}
          popup="dialog"
          indicator
        >
          <QuireIcon name="slidersHorizontal" />
        </QuireToolbarDisclosure>
      </QuirePopoverTrigger>
      <QuirePopoverContent padding="none" className="qk-board-surface" width="min(292px, calc(100vw - 24px))">
        <div className="qk-board-surface-list" data-compact={!!active}>
          {active && (
            <QuireSelect
              size="sm"
              label={entry.label}
              width="100%"
              value={active.key}
              items={entry.groups.map((row) => ({ label: row.label, value: row.key }))}
              onValueChange={(value) => {
                if (value) choose(value);
              }}
            />
          )}
          {open &&
            (active ? [active] : entry.groups).map((row) => (
              <div className="qk-board-surface-row" key={row.key} data-property={row.key}>
                {!active && row.control !== "slider" && row.control !== "action" && <span>{row.label}</span>}
                {row.control === "action" ? <QuireButton variant="ghost" size="sm" onClick={() => row.commit("0")}
                  leading={<QuireIcon name={row.value === "1" ? "minus" : "plus"}/>}>{row.label}</QuireButton>
                  : row.control === "slider" ? <QuireSlider key={row.key + row.value} label={row.label} min={0} max={100}
                  step={1} unit="%" defaultValue={[Number(row.value)]} onValueChangeEnd={values => row.commit(String(values[0]))} /> : row.items.length>5 ? <QuireSelect size="sm" width="100%" items={row.items} label={row.label} value={row.value??""} onValueChange={value=>row.commit(value??null)} /> : <QuireSegmented
                  size="sm"
                  equal
                  label={row.label}
                  value={row.value ?? ""}
                  items={row.items}
                  onValueChange={(value) => row.commit(value ?? null)}
                  renderItem={(item) =>
                    row.control === "choice" || ["opacity","textAlign","verticalAlign"].includes(row.key) ? (
                      item.label
                    ) : (
                      <QuireTooltipRoot placement="top">
                        <QuireTooltipTrigger asChild>
                          <canvas
                            className="qk-board-swatch"
                            aria-hidden="true"
                            ref={(el) => {
                              if (el) row.sample(el, item.value);
                            }}
                          />
                        </QuireTooltipTrigger>
                        <QuireTooltipContent content={item.label} />
                      </QuireTooltipRoot>
                    )
                  }
                />}
                {row.key==="opacity" && <QuireSlider key={row.value??"mixed"} hideLabel label={row.label} min={0} max={100} step={1} unit="%" defaultValue={[Number(row.value??100)]} onValueChangeEnd={values=>row.commit(String(values[0]))} />}
              </div>
            ))}
        </div>
      </QuirePopoverContent>
    </QuirePopoverRoot>
  );
}
