import type { FlowchartEntityField, FlowchartNode, FlowchartNodeContent } from "@quirekit/flowchart";
import { flowEditorFailure, flowEditorText } from "../../locale/resolve";
import type { FlowMemberDraft } from "./types";

/** @param node - Opening snapshot. @returns A transient row identity independent of each row's position. */
export function createFlowMembers(node: FlowchartNode): FlowMemberDraft {
  return { uml: !!node.uml, title: node.text, attributes: node.uml?.attributes.join("\n") ?? "",
    operations: node.uml?.operations.join("\n") ?? "", error: "", composing: false,
    fields: (node.entity?.fields ?? []).map((field, localId) => ({ ...field, localId })) };
}

/** @param text - Section draft. @returns Literal lines preserving spaces and visibility prefixes. */
function rows(text: string): string[] { return text ? text.split(/\r?\n/u) : []; }

/** @param draft - Current editing fields. @returns Whether the native form can submit one complete node. */
function valid(draft: FlowMemberDraft): boolean {
  return draft.uml
    ? [rows(draft.attributes), rows(draft.operations)].every(lines => lines.length <= 100 && lines.every(line => line.length <= 300 && !line.includes("\t")))
    : draft.fields.length <= 100 && draft.fields.every(field => field.name.trim().length > 0 && field.name.length <= 300 && field.type.length <= 300);
}

/** @param draft - Transient inputs. @param locale - Host language. @returns Identical field labels and available actions. */
export function flowMemberControls(draft: FlowMemberDraft, locale: string) {
  const t = flowEditorText.bind(null, locale), { uml } = draft;
  const invalid = !valid(draft);
  return {
    title: t(uml ? "编辑类成员" : "编辑实体字段"),
    description: t(uml ? "每行一个成员，保留 + 公有、− 私有、# 受保护、~ 包可见及类型、方法签名。" : "字段顺序与 PK/FK 标记保存在图形源中。连线连接实体轮廓，不随字段行绑定。"),
    name: t(uml ? "类名称" : "实体名称"), confirm: t(uml ? "应用类成员" : "应用字段"),
    hint: invalid ? t(uml ? "每个分区最多 100 行，每行最多 300 字符，不支持制表符。" : "请填写字段名，每项最多 300 字符。") : "",
    error: flowEditorFailure(locale,draft.error), disabled: draft.composing || invalid, canAdd: draft.fields.length < 100,
    sections: [{ key: "attributes", label: t("属性（每行一个）") }, { key:"operations", label:t("方法（每行一个）") }] as const,
    keys: [{ value:"none", label:t("普通字段") }, { value:"primary", label:t("PK 主键") },
      { value:"foreign", label:t("FK 外键") }, { value:"primary-foreign", label:"PK/FK" }],
    headings: [t("字段名"), t("类型"), t("键"), t("顺序")],
  };
}

/** @param initial - Entity or class draft. @param publish - Native framework state update.
 * @returns Private editing commands with a single guarded graph mutation. */
export function bindFlowMembers(initial: FlowMemberDraft, publish: (value: FlowMemberDraft) => void) {
  let draft = initial, serial = initial.fields.length;
  /** @param patch - Uncommitted fields or localized failure. */
  function patchState(patch: Partial<FlowMemberDraft>): void { draft = { ...draft, ...patch }; publish(draft); }
  return {
    /** @param change - Literal text or current IME ownership. */
    update(change: Partial<Pick<FlowMemberDraft, "title" | "attributes" | "operations" | "composing">>): void { patchState(change); },
    /** @param id - Stable row key. @param values - Changed columns. */
    field(id: number, values: Partial<FlowchartEntityField>): void {
      patchState({ fields: draft.fields.map(field => field.localId === id ? { ...field, ...values } : field) });
    },
    /** Appends one editable field without reusing a removed row's key. */
    add(): void {
      if (draft.fields.length < 100) patchState({ fields: [...draft.fields, { localId:serial++, name:"field", type:"", key:"none" }] });
    },
    /** @param id - Removed row identity. */
    remove(id: number): void { patchState({ fields: draft.fields.filter(field => field.localId !== id) }); },
    /** @param id - Existing row. @param offset - Immediate neighbor in document order. */
    move(id: number, offset: -1 | 1): void {
      const fields = [...draft.fields], index = fields.findIndex(field => field.localId === id), target = index + offset;
      if (index < 0 || !fields[target]) return;
      [fields[index], fields[target]] = [fields[target]!, fields[index]!];
      patchState({ fields });
    },
    /** @param apply - Atomic content commit. @param close - Dismiss only after acceptance. */
    save(apply: (content: FlowchartNodeContent) => void, close: () => void): void {
      if (draft.composing || !valid(draft)) return;
      const { title:text, uml, fields, attributes, operations } = draft;
      try {
        apply(uml ? { text, uml: { attributes:rows(attributes), operations:rows(operations) } }
          : { text, entity: { fields: fields.map(({ name,type,key }) => ({ name,type,key })) } });
        close();
      } catch (reason) { patchState({ error: reason instanceof Error ? reason.message : String(reason) }); }
    },
  };
}
