import type { QuireKitMenuEntry } from "../../menu/types";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent } from "../types";
import type { ToolbarMenuOptions, ToolbarMenuRoute, ToolbarMenuRows } from "./types";

/** Joins identities into a row value; it cannot appear in a control or menu value. */
const joint = "\u001f";

/**
 * Presents toolbar controls as menu rows without changing what they do.
 *
 * Actions and toggles become rows, menus become submenus, and a control with a panel becomes a row that
 * opens it. Row values carry their full ancestry, so two menus may use the same value for different rows.
 *
 * @param entries - Controls in display order.
 * @param options - Ancestry and closing policy.
 * @returns Rows and the control behind each of them.
 */
export function toolbarMenuRows(entries: readonly QuireKitToolbarEntry[], options: ToolbarMenuOptions = {}): ToolbarMenuRows {
  const { keepOpen = false, hasContent = false } = options;
  const routes = new Map<string, ToolbarMenuRoute>();
  const closing = { closeOnSelect: !keepOpen };

  /** @param route - Control behind a row. @param value - Unique row value. @returns The value. */
  function register(route: ToolbarMenuRoute, value = [...route.path, ...(route.row === undefined ? [] : [route.row])].join(joint)): string {
    routes.set(value, route);
    return value;
  }

  /** @param item - Menu owning the rows. @param path - Its ancestry. @param rows - One of its levels. @returns The same rows with unique values. */
  function menuRows(item: QuireKitToolbarEntry, path: readonly string[], rows: readonly QuireKitMenuEntry[]): QuireKitMenuEntry[] {
    return rows.map(row => {
      const branch = row.children !== undefined;
      const value = branch || row.kind === "separator" ? [...path, row.value].join(joint) : register({ item, path, row: row.value, panel: false });
      return {
        ...row, value, ...(branch ? {} : closing),
        ...(row.selectedValue === undefined ? {} : { selectedValue: [...path, row.selectedValue].join(joint) }),
        ...(branch ? { children: menuRows(item, path, row.children!) } : {})
      };
    });
  }

  /** @param level - Controls. @param parent - Ancestry. @param blocked - Whether an enclosing control is unavailable. @returns Rows. */
  function project(level: readonly QuireKitToolbarEntry[], parent: readonly string[], blocked: boolean): QuireKitMenuEntry[] {
    return level.filter(item => !item.hidden).flatMap((item): QuireKitMenuEntry[] => {
      const path = [...parent, item.value];
      const disabled = blocked || !!item.disabled;
      if (item.kind === "separator") return [{ value: path.join(joint), label: "", kind: "separator" }];
      if (item.kind === "group") return [{ value: path.join(joint), label: item.label, kind: "group", children: project(item.children ?? [], path, disabled) }];
      const base = {
        value: path.join(joint), label: item.rowLabel ?? (item.kind === "selector" ? item.label : item.text ?? item.label),
        ...(item.icon === undefined ? {} : { icon: item.icon }),
        ...(item.iconData === undefined ? {} : { iconData: item.iconData }),
        ...(item.fileKind === undefined ? {} : { fileKind: item.fileKind }),
        ...(item.shortcut === undefined ? {} : { shortcut: item.shortcut }),
        ...(item.description === undefined ? {} : { description: item.description }),
        ...(disabled ? { disabled } : {}),
        ...(item.disabledReason === undefined ? {} : { reason: item.disabledReason })
      };
      if (item.kind === "menu") {
        const children = item.children === undefined ? menuRows(item, path, item.items ?? []) : project(item.children, path, disabled);
        if (!item.inline) return [{ ...base, kind: "submenu", children }];
        return disabled ? children.map(row => ({ ...row, disabled, reason: row.reason ?? item.disabledReason })) : children;
      }
      if (item.kind === "split" && item.items !== undefined) {
        // The split's own action leads its submenu, so neither half is lost.
        const action = { ...base, value: register({ item, path, panel: false }, [...path, ""].join(joint)), label: item.actionLabel ?? item.label,
          ...closing, disabled: disabled || !!item.actionDisabled, ...(item.pressed === undefined ? {} : { checked: item.pressed === true }) };
        return [{ ...base, kind: "submenu", children: [action, { value: [...path, "separator"].join(joint), label: "", kind: "separator" },
          ...menuRows(item, path, item.items)] }];
      }
      const panel = item.kind === "selector" || item.kind === "split" || item.kind === "custom"
        || item.kind === "disclosure" && (item.contentRenderer !== undefined || hasContent);
      const blockedPanel = panel && !disabled && item.disclosureDisabled ? { disabled: true } : {};
      const checked = item.kind === "toggle" ? item.pressed === true : panel && item.pressed === true ? true : undefined;
      register({ item, path, panel });
      return [{ ...base, ...blockedPanel, ...(panel ? { closeOnSelect: true, disclosure: true } : closing), ...(checked === undefined ? {} : { checked }) }];
    });
  }
  return { items: project(entries, options.path ?? [], false), routes };
}

/**
 * Describes a chosen row as the intent its control would have sent from the row.
 * @param route - Control behind the row.
 * @returns The host's ordinary toolbar event.
 */
export function toolbarMenuEvent({ item, path, row }: ToolbarMenuRoute): QuireKitToolbarExecuteEvent {
  if (row !== undefined) return { item, value: row, path: [...path, row], source: "menu", payload: item.payload };
  return { item, value: item.value, path, payload: item.payload,
    ...(item.kind === "toggle" ? { source: "toggle", pressed: item.pressed !== true } : { source: "action" }) };
}
