import type { Messages } from "../../locale/components/edit-bar";
import type { QuireKitEditBarEntry, QuireKitEditBarKeyboardRequest } from "./types";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent } from "../toolbar/types";
import type { QuireKitMenuEntry } from "../menu/types";
import { quireKitEditorIconData } from "../icon/catalog";

// Reserved identities of the bar's own controls; host entries use their own values.
const keyboardValue = "qk-edit-bar-keyboard";
const moreValue = "qk-edit-bar-more";

/**
 * @param options - Host entries, keyboard and locale.
 * @param change - Panel visibility request.
 * @param request - Keyboard request.
 * @param execute - Forward a command without the internal More path.
 * @returns Active panel, bar items and dispatch.
 */
export function editBarModel({ entries, panel, keyboard, text, more, portalTarget }: {
  entries: readonly QuireKitEditBarEntry[]; panel: string | null; keyboard: boolean; text: Messages;
  more: readonly QuireKitMenuEntry[] | undefined; portalTarget: string | HTMLElement | undefined;
}, change: (panel: string | null) => void, request: (action: QuireKitEditBarKeyboardRequest) => void,
  execute: (event: QuireKitToolbarExecuteEvent) => void) {
  const visible = entries.filter(entry => !entry.hidden);
  const overflow = visible.filter(entry => entry.placement === "more");
  const active = visible.find(entry => entry.value === panel && entry.panel !== undefined);

  const moreItems: readonly QuireKitMenuEntry[] = ([
    ...overflow.map(entry => ({ value: entry.value, label: entry.label, ...(entry.icon === undefined ? {} : { icon: entry.icon }),
      ...(entry.disabled === undefined ? {} : { disabled: entry.disabled }) })),
    ...(overflow.length > 0 && more !== undefined && more.length > 0 ? [{ value: "qk-edit-bar-more-separator", label: "", kind: "separator" as const }] : []),
    ...(more ?? [])
  ]);

  const items: readonly QuireKitToolbarEntry[] = ([
    { value: keyboardValue, label: keyboard ? text.hideKeyboard : text.keyboard, iconData: quireKitEditorIconData.keyboard },
    ...visible.filter(entry => entry.placement !== "more").map(entry => barEntry(entry)),
    ...(moreItems.length > 0 ? [{
      value: moreValue, label: text.more, kind: "menu" as const, trigger: "disclosure" as const, indicator: false,
      iconData: quireKitEditorIconData.moreHorizontal, items: moreItems, overlayProps: portalTarget === undefined ? {} : { portalTarget }
    }] : [])
  ]);

  /**
   * Projects one host entry onto the bar.
   *
   * @param entry - Host entry in its fixed position.
   * @returns A disclosure for a panel entry, otherwise an immediate action.
   */
  function barEntry(entry: QuireKitEditBarEntry): QuireKitToolbarEntry {
    return {
      value: entry.value, label: entry.label,
      ...(entry.icon === undefined ? {} : { icon: entry.icon }),
      ...(entry.text === undefined ? {} : { text: entry.text }),
      ...(entry.disabled === undefined ? {} : { disabled: entry.disabled }),
      ...(entry.panel === undefined ? {} : { kind: "disclosure" as const, popup: false as const, expanded: active?.value === entry.value })
    };
  }

  /** @param event - Activation on the bar itself. */
  function barExecute(event: QuireKitToolbarExecuteEvent): void {
    const value = event.path[0];
    if (value === keyboardValue) {
      if (active !== undefined) { change(null); request("show"); }
      else request(keyboard ? "hide" : "show");
      return;
    }
    const chosen = value === moreValue ? overflow.find(candidate => candidate.value === event.value) : undefined;
    if (value === moreValue && chosen === undefined) { execute({ ...event, path: event.path.slice(1) }); return; }
    const entry = chosen ?? visible.find(candidate => candidate.value === value);
    if (entry?.panel === undefined) { execute({ ...event, path: [entry?.value ?? value ?? ""] }); return; }
    // The same entry closes its panel and returns to typing; another entry takes the keyboard's place.
    if (active?.value === entry.value) { change(null); request("show"); }
    else { change(entry.value); request("hide"); }
  }

  return { items, active, barExecute };
}
