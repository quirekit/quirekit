import { useRef, useState, type KeyboardEvent } from "react";
import { type MathEditor, type MathMatrixEnvironment } from "@quirekit/math";
import { formulaGallery, formulaInsertion, formulaDensity, formulaGroups, moveFormulaChoice,
  type FormulaCatalogItem, type MathUiText } from "@quirekit/math-ui/controls";
import { QuireButton, QuireInput, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot,
  QuireSelect, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui-react";
import { FormulaSvg } from "../svg";
import { Matrix } from "./matrix";

/** @param props - Current formula command owner. @returns Inline command search anchored at the structural caret. */
export function CommandMenu({ editor, text, focus }: { editor: MathEditor; text: MathUiText; focus: () => void }) {
  const close = () => { editor.setCommandOpen(false); focus(); };
  return <QuirePopoverRoot open restoreFocus={false} placement="bottom-start" onOpenChange={open => { if (!open) close(); }}>
    <QuirePopoverAnchor><span className="qk-math-command-anchor" /></QuirePopoverAnchor>
    <QuirePopoverContent className="qk-math-command" onPointerDown={e => e.stopPropagation()}>
      <Palette editor={editor} text={text} close={close} />
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}

/** @param props - With a group, a toolbar category. Otherwise, inline command search. @returns The shared formula chooser. */
export function Palette({ editor, text, close, initialGroup }: { editor: MathEditor; text: MathUiText; close: () => void; initialGroup?: string }) {
  const [query, search] = useState(""), [group, select] = useState(initialGroup);
  const [matrix, configure] = useState<MathMatrixEnvironment>();
  const [active, move] = useState(0);
  const container = useRef<HTMLDivElement>(null);
  const {items, configuring, highlight} = formulaGallery(group, query, matrix, active);
  const m = text.messages;
  /** @param value - Canonical structure or literal symbol identity. */
  function choose(value: string): void {
    if (!group) editor.chooseCommand(value);
    else {
      const action = formulaInsertion(value);
      if (!action) return;
      if (action.kind === "matrix") { configure(action.environment); search(""); move(0); return; }
      if (action.kind === "symbol") editor.insertText(action.text);
      else editor.insertTemplate(action.template);
    }
    close();
  }
  /** @param event - Native movement among visible tile centers, ignoring IME composition. */
  function keydown(event: KeyboardEvent<HTMLInputElement>): void {
    if (configuring || event.nativeEvent.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      const buttons = Array.from(container.current?.querySelectorAll(".qk-math-choice") ?? []);
      const next = moveFormulaChoice(buttons, active, event.key);
      move(next);
      buttons[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      const item = items[active];
      if (item) choose(item.value);
    }
  }
  const input = <QuireInput value={query} onValueChange={value => { search(value); move(0); }}
    aria-label={group ? m.searchTemplates : m.searchCommands} placeholder={group ? m.searchTemplatesPlaceholder : m.searchCommandsPlaceholder}
    size="sm" width="100%" onKeyDown={keydown} />;
  return <div ref={container} className={group ? "qk-math-gallery__body qk-layout-column" : "qk-math-command__body qk-layout-column"}>
    {group ? <div className="qk-math-gallery__header qk-layout-row">
      {input}
      {!query.trim() ? <QuireSelect value={group} label={m.category} items={formulaGroups.map(item => ({ value: item.value, label: text.name(item) }))}
        onValueChange={v => { if (v) { select(v); configure(undefined); move(0); } }} layerOffset={1} size="sm" width="152px" contentWidth="min(240px, calc(100vw - 32px))" />
        : <span className="qk-math-gallery__caption">{m.allCategories}</span>}
    </div> : input}
    {matrix && configuring ? <Matrix environment={matrix} text={text} back={() => configure(undefined)}
      insert={template => { editor.insertTemplate(template); close(); }} />
      : <Grid items={items} text={text} active={highlight} label={group ? m.gallery : m.commands} choose={choose} />}
  </div>;
}

/** @param props - Search results in canonical order. @returns Visible MathJax tiles with the same density as the Vue gallery. */
function Grid({ items, text, active, label, choose }: {
  items: readonly FormulaCatalogItem[]; text: MathUiText; active: number; label: string; choose: (value: string) => void;
}) {
  return <div className="qk-math-grid qk-layout-field" data-density={formulaDensity(items)} role="group" aria-label={label}>
    {items.map((item, index) => <QuireTooltipRoot key={item.value}>
      <QuireTooltipTrigger asChild>
        <QuireButton size="sm" variant="ghost" aria-label={text.name(item)} onMouseDown={event => event.preventDefault()}
          className={["qk-math-choice", index === active && "is-current", item.wide && "is-wide",
            (item.group === "greek" || item.group === "symbols") && "is-compact"].filter(Boolean).join(" ")}
          onClick={() => choose(item.value)}><FormulaSvg tile document={item.document} text={text} /></QuireButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={text.name(item)} />
    </QuireTooltipRoot>)}
    {!items.length && <span className="qk-math-grid__empty">{text.messages.noMatch}</span>}
  </div>;
}
