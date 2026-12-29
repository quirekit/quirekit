import { useState } from "react";
import { QuireButton, QuireDialogContent, QuireField, QuireIcon, QuireIconButton, QuireInput, QuireSelect, QuireTextarea } from "@quirekit/ui-react";
import type { FlowchartFieldKey } from "@quirekit/flowchart";
import { bindFlowMembers, createFlowMembers, flowMemberControls, flowEditorText } from "@quirekit/flow-editor/controls";
import type { FlowTextPanelProps } from "./types";

/** @param props - Captured class or entity. @returns A form with a single reversible content update. */
export function Members({ request, target, locale, close }: FlowTextPanelProps) {
  const [draft, setDraft] = useState(() => createFlowMembers(request.node));
  const [actions] = useState(() => bindFlowMembers(draft, setDraft));
  const t = flowEditorText.bind(null, locale), controls = flowMemberControls(draft, locale);
  /** Confirms one complete class or entity against the opening target. */
  function save(): void { actions.save(content => target.members(request, content), close); }
  return <QuireDialogContent title={controls.title} description={controls.description} size="large"
    {...(draft.uml ? { height:"auto" as const } : { className:"qk-flow-members" })}
    footer={<><QuireButton variant="outline" onClick={close}>{t("取消")}</QuireButton>
      <QuireButton color="primary" variant="solid" disabled={controls.disabled} onClick={save}>{controls.confirm}</QuireButton></>}>
    <form className={draft.uml ? "qk-flow-class-form qk-layout-section" : "qk-flow-members__form qk-layout-section"}
      onSubmit={event => { event.preventDefault(); save(); }}
      onCompositionStart={() => actions.update({ composing:true })} onCompositionEnd={() => actions.update({ composing:false })}>
      <QuireField label={controls.name} width="100%">{({ controlProps }) =>
        <QuireInput {...controlProps} value={draft.title} onValueChange={title => actions.update({ title })} width="100%" maxLength={10000} />}</QuireField>
      {draft.uml ? <div className="qk-flow-class-form__sections qk-layout-section">
        {controls.sections.map(({ key, label }) =>
          <QuireField key={key} label={label} width="100%">{({ controlProps }) => <QuireTextarea {...controlProps} value={draft[key]}
            onValueChange={value => actions.update({ [key]:value })} width="100%" rows={8} maxLength={30100} spellCheck={false} />}</QuireField>)}
      </div> : <>
        <div className="qk-flow-members__head qk-layout-caption" aria-hidden="true">{controls.headings.map(label => <span key={label}>{label}</span>)}</div>
        <div className="qk-flow-members__rows qk-layout-field" role="group" aria-label={t("实体字段")}>
          {draft.fields.map((field, index) => <div key={field.localId} className="qk-flow-members__row">
            {(["name", "type"] as const).map(key => <QuireInput key={key} value={field[key]} maxLength={300} width="100%"
              aria-label={t(key === "name" ? "字段 {index} 名称" : "字段 {index} 类型", { index:index + 1 })}
              onValueChange={value => actions.field(field.localId, { [key]:value })} />)}
            <QuireSelect value={field.key} width="100%" label={t("字段 {index} 键", { index:index + 1 })} items={controls.keys}
              onValueChange={key => key && actions.field(field.localId, { key:key as FlowchartFieldKey })} />
            <div className="qk-flow-members__row-actions">
              {([[-1, "上移字段 {index}", "moveUp"], [1, "下移字段 {index}", "moveDown"], [0, "删除字段 {index}", "trash"]] as const).map(([delta, label, icon]) =>
                <QuireIconButton variant="ghost" key={icon} label={t(label, { index:index + 1 })} disabled={!draft.fields[index + delta]}
                  onClick={() => delta ? actions.move(field.localId, delta) : actions.remove(field.localId)}><QuireIcon name={icon} /></QuireIconButton>)}
            </div>
          </div>)}
        </div>
        <QuireButton variant="outline" disabled={!controls.canAdd} onClick={actions.add}>{t("添加字段")}</QuireButton>
      </>}
      {controls.hint && <p role="status">{controls.hint}</p>}
      {controls.error && <p role="alert">{controls.error}</p>}
    </form>
  </QuireDialogContent>;
}
