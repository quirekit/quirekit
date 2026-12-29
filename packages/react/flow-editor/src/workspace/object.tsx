import { useState } from "react";
import { canReplaceShapes, flowEditorText, flowGeometryFields, flowPaletteGroups } from "@quirekit/flow-editor/controls";
import { QuireButton, QuireEmptyState, QuireField, QuireIcon, QuireInput, QuireInputNumber, QuirePresetGallery, QuireTabs,
  type QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import type { FlowScope } from "./types";

/** @param props - Current command target and active section. @returns Replacement and geometry editor. */
export function ObjectSettings({ context, geometry, execute, close }: {
  context: FlowScope; geometry: boolean; execute: (payload: unknown) => void; close: () => void;
}) {
  const { engine, state, locale, locked } = context;
  const t = flowEditorText.bind(null, locale);
  const [query, setQuery] = useState(""), [tab, setTab] = useState(geometry || !canReplaceShapes(state!) ? "geometry" : "shape");
  const groups = flowPaletteGroups(locale, query, true), selected = new Set(state!.selectedShapes);
  const expected = engine!.getGeometry(), shape = state!.selectedIds.length === 1 ? state!.selectedShapes[0] : undefined;
  return <section className="qk-flow-object-panel qk-layout-section" aria-label={t("图形属性")}>
    <QuireTabs value={tab} onValueChange={setTab} label={t("图形设置")} renderPanels={false}
      items={[{ value: "shape", label: t("更换形状"), disabled: !canReplaceShapes(state!) }, { value: "geometry", label: t("位置与尺寸") }]} />
    <div className="qk-flow-object-panel__content">
      {tab === "geometry" ? <div className="qk-flow-geometry qk-layout-section" role="group" aria-label={t("位置与尺寸")}>
        <div className="qk-flow-geometry__fields qk-layout-field">{flowGeometryFields.map(({ key, label, min, max }) =>
          <QuireField key={key + String(expected.values[key])} label={t(label)} width="100%" disabled={locked || !expected.editable[key]}
            mixed={expected.values[key] === null} mixedText={t("多个值")} meta={key === "rotation" ? "°" : "px"}>
            {({ controlProps }) => <QuireInputNumber {...controlProps} defaultValue={String(expected.values[key] ?? "")}
              label={t(label)} width="100%" placeholder={t("混合")} min={min} max={max} step={1} smallStep={0.1} largeStep={10} clampValueOnBlur={false}
              onValueCommit={({ value }) => {
                if (value.trim() && Number(value) >= min && Number(value) <= max && Number(value) !== expected.values[key])
                  execute({ kind: "geometry", editor: engine, expected, patch: { [key]: Number(value) } });
              }} />}
          </QuireField>)}</div>
      </div> : <section className="qk-flow-replace qk-layout-field" aria-label={t("更换图形")}>
        <QuireInput value={query} onValueChange={setQuery} aria-label={t("查找替换图形")} placeholder={t("查找图形")} width="100%" clearable />
        <p>{t("保留文字、样式、尺寸和连线")}</p>
        <div className="qk-flow-replace__groups">
          {groups.map(group => <QuirePresetGallery key={group.label} label={t(group.label)} items={group.shapes.map(item => ({ value: item.shape, label: t(item.label) }))}
            value={selected.size === 1 ? group.shapes.find(item => selected.has(item.shape))?.shape ?? null : null}
            disabled={locked} minItemWidth="62px" maxHeight="none" reserveColumns
            onSelect={shape => { execute({ kind: "shape", editor: engine, expected, shape }); close(); }}
            renderPreview={({ item }) => {
              const icon = group.shapes.find(entry => entry.shape === item.value)!;
              return <svg viewBox={icon.viewBox} aria-hidden="true"><path d={icon.outline} />{icon.detail && <path d={icon.detail} />}</svg>;
            }} />)}
          {!groups.length && <QuireEmptyState size="sm" role="status" title={t("没有匹配的图形")} />}
        </div>
      </section>}
    </div>
    {(shape === "er-entity" || shape === "uml-class" || shape === "image") && <QuireButton variant="outline" disabled={locked}
      leading={<QuireIcon name={shape === "image" ? "image" : shape === "uml-class" ? "listTree" : "tableProperties"} />}
      onClick={() => { close(); execute(shape === "image" ? "media-edit" : "edit-members"); }}>
      {t(shape === "image" ? "编辑图片" : shape === "uml-class" ? "编辑类成员" : "编辑字段")}</QuireButton>}
  </section>;
}

/** @param props - Managed toolbar popup. @returns Object attributes. */
export function ObjectPanel({ scope }: { scope: QuireKitToolbarRendererScope }) {
  return <ObjectSettings context={scope.context as FlowScope} geometry={false} execute={scope.execute} close={() => scope.setExpanded(false)} />;
}
