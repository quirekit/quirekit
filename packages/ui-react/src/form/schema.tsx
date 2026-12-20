import { validateSchemaTree } from "@quirekit/ui/shared";
import { Checkbox } from "@ark-ui/react/checkbox";
import { Switch } from "@ark-ui/react/switch";
import { createElement, type ReactNode } from "react";
import { withRef } from "../shared/react";
import { QuireInput, QuireTextarea, QuireFieldset, QuireInputNumber } from "../fields";
import { CheckboxMark } from "../fields/choice/checkbox-mark";
import { QuireSelect } from "../select/select";
import { QuireForm, QuireFormField } from "./form";
import type { QuireSchemaFormProps, QuireKitSchemaRegistry, QuireKitSchemaNode, QuireKitSchemaCondition,
  QuireKitSchemaFieldSlotProps } from "./types";

/** @param value - Scalar form state. @returns Controlled string including the empty value. */
const scalar = (value: unknown) => value == null ? "" : String(value);
const builtins: QuireKitSchemaRegistry = {
  input: { component: QuireInput, toControl: scalar },
  textarea: { component: QuireTextarea, toControl: scalar },
  select: { component: QuireSelect, toControl: scalar },
  number: { component: QuireInputNumber, toControl: scalar }
};

/** @param slot - Registered control association. @param registry - Trusted host adapters. @returns An explicitly registered control. */
function control(slot: QuireKitSchemaFieldSlotProps, registry: QuireKitSchemaRegistry) {
  const { field, controlProps, value, setValue, form } = slot;
  const { onValueChange, value: display, width, ...association } = controlProps;
  const { name, id, required, disabled, readOnly, invalid } = association;
  const custom = Object.hasOwn(registry, field.control) && registry[field.control];
  if (!custom && (field.control === "checkbox" || field.control === "switch")) {
    // The field already owns the visible label. Bind it directly to the hidden native input.
    const root = { name, required, disabled, readOnly, invalid, checked: !!value };
    const input = { id, "aria-describedby": association["aria-describedby"], "aria-errormessage": association["aria-errormessage"] };
    return field.control === "switch" ? <Switch.Root {...root} className="qk-switch qk-switch--sm" onCheckedChange={e => setValue(e.checked)}>
      <Switch.HiddenInput {...input} role="switch" />
      <Switch.Control className="qk-switch__control qk-switch__control--sm"><Switch.Thumb className="qk-switch__thumb qk-switch__thumb--sm" /></Switch.Control>
    </Switch.Root> : <Checkbox.Root {...root} className="qk-checkbox qk-checkbox--sm" onCheckedChange={e => setValue(e.checked === true)}>
      <Checkbox.HiddenInput {...input} />
      <Checkbox.Control asChild>
        <CheckboxMark checked={root.checked} size="sm" />
      </Checkbox.Control>
    </Checkbox.Root>;
  }
  const adapter = custom || (Object.hasOwn(builtins, field.control) ? builtins[field.control] : undefined);
  if (!adapter) throw new Error("Unknown QuireSchemaForm control " + field.control + ". Register it or provide a field renderer.");
  const event = adapter.updateEvent ?? "onValueChange";
  const handler = /^on[A-Z]/.test(event) ? event : "on" + event[0]?.toUpperCase() + event.slice(1);
  return createElement(adapter.component, {
    ...((custom || field.control === "select" || field.control === "number") && { label: field.label }),
    width: width ?? "100%", ...field.props, ...association,
    [adapter.modelProp ?? "value"]: adapter.toControl ? adapter.toControl(value) : value,
    [handler]: (next: unknown) => {
      try { onValueChange(adapter.fromControl ? adapter.fromControl(next) : next); }
      catch (error) { form.reportError(error); }
    }
  });
}

/** @param props - Trusted tree and adapter registry. @returns One form with nested semantic fieldsets. */
export const QuireSchemaForm = /* @__PURE__ */ withRef(function QuireSchemaForm({ fields, registry = {}, renderFields = {}, children, ...props }: QuireSchemaFormProps) {
  validateSchemaTree(fields);
  return <QuireForm {...props}>{form => {
    /** @param check - Optional condition. @param fallback - Default visibility or edit policy. @returns Current predicate value. */
    const condition = (check: QuireKitSchemaCondition | undefined, fallback = false) => typeof check === "function" ? check(form.values) : check ?? fallback;
    /** @param nodes - Sibling definitions. @param locked - Parent disablement. @param fixed - Parent read-only status. @returns Visible fields only. */
    function tree(nodes: readonly QuireKitSchemaNode[], locked = false, fixed = false): ReactNode {
      return nodes.map(node => {
        if (!condition(node.visible, true)) return null;
        const disabled = locked || condition(node.disabled);
        const readOnly = fixed || condition(node.readOnly);
        if ("children" in node) return <QuireFieldset key={node.key} legend={node.legend} disabled={disabled} width="100%"
          {...(node.legendHidden !== undefined && { legendHidden: node.legendHidden })}
          {...(node.description && { description: node.description })} {...(node.appearance && { appearance: node.appearance })}
          {...(node.orientation && { orientation: node.orientation })}>{tree(node.children, disabled, readOnly)}</QuireFieldset>;
        const { key, control: kind, props: extra, visible, ...field } = node;
        return <QuireFormField<unknown> {...field} key={key ?? node.name} disabled={disabled} readOnly={readOnly}>
          {state => {
            const slot = { ...state, field: node, form };
            return Object.hasOwn(renderFields, node.name) ? renderFields[node.name]!(slot) : control(slot, registry);
          }}
        </QuireFormField>;
      });
    }
    return <>{tree(fields)}{typeof children === "function" ? children(form) : children}</>;
  }}</QuireForm>;
});
