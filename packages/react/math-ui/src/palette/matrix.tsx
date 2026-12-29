import { useMemo, useState } from "react";
import { createMathTemplatePreview, type MathMatrixEnvironment, type MathTemplate } from "@quirekit/math";
import { formulaMatrix, formulaDimensions, type MathUiText } from "@quirekit/math-ui/controls";
import { QuireButton, QuireSelect } from "@quirekit/ui-react";
import { FormulaSvg } from "../svg";

/** @param props - Admitted matrix environment and host callbacks. @returns One complete insertion, including fixed-width cases. */
export function Matrix({ environment, text, back, insert }: {
  environment: MathMatrixEnvironment; text: MathUiText; back: () => void; insert: (template: MathTemplate) => void;
}) {
  const [rows, setRows] = useState("2"), [columns, setColumns] = useState("2");
  const template = useMemo(() => formulaMatrix(environment, rows, columns), [environment, rows, columns]);
  const preview = useMemo(() => createMathTemplatePreview(template), [template]);
  const m = text.messages;
  return <div className="qk-math-matrix qk-layout-form">
    <div className="qk-math-matrix__settings qk-layout-row">
      <span>{text.name(template)}</span>
      <label className="qk-math-matrix__dimension qk-layout-row">{m.rows}<QuireSelect label={m.rowCount} items={formulaDimensions}
        portalled={false} width="64px" size="sm" value={rows} onValueChange={v => v && setRows(v)} /></label>
      <label className="qk-math-matrix__dimension qk-layout-row">{m.columns}<QuireSelect label={m.columnCount} items={formulaDimensions}
        portalled={false} width="64px" size="sm" disabled={environment === "cases"} value={columns} onValueChange={v => v && setColumns(v)} /></label>
    </div>
    <div className="qk-math-matrix__preview" aria-label={m.matrixPreview}><FormulaSvg document={preview} text={text} /></div>
    <div className="qk-math-matrix__actions qk-layout-row">
      <QuireButton size="sm" variant="text" onClick={back}>{m.matrixBack}</QuireButton>
      <QuireButton size="sm" variant="solid" onClick={() => insert(template)}>{m.matrixInsert}</QuireButton>
    </div>
  </div>;
}
