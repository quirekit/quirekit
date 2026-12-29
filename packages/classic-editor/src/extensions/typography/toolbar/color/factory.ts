import { computed, markRaw, nextTick, onBeforeUnmount, ref, shallowRef } from "vue";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import type { ClassicEditorToolbarContribution, ClassicEditorToolbarContributionState } from "@classic/types";
import { resolveBuiltinClassicEditorMessage } from "@classic/localization";
import type { ClassicEditorColorTarget } from "../../types";
import { resolveClassicColorToolbarTarget } from "./targets";
import { classicColorDisclosureLabel, createClassicColorSession } from "./session";
import ColorControl from "./control.vue";
import ColorMenuBody from "./menu-body.vue";

/** Split-action states shared across editor states, so an unchanged state keeps one identity. */
const plainAction: { readonly pressed?: boolean } = Object.freeze({});
const pressedAction: { readonly pressed?: boolean } = Object.freeze({ pressed: true });
const releasedAction: { readonly pressed?: boolean } = Object.freeze({ pressed: false });

/**
 * Adapts document color commands to the complete public ColorPicker.
 * @param state - Reactive Classic context.
 * @param target - Document color slot.
 * @returns Document color state and guarded preview, commit and reset operations.
 */
export function useClassicColorToolbar(state: ClassicEditorToolbarContributionState, target: ClassicEditorColorTarget) {
  let mounted = true;
  let focusRequest = 0;
  onBeforeUnmount(() => { mounted = false; });
  const context = computed(() => state.context);
  const session = createClassicColorSession(context.value.editor, target);
  const { slot, palette } = session;
  const label = computed(() => resolveBuiltinClassicEditorMessage(context.value.locale, slot.messageKey));
  const disclosureLabel = computed(() => classicColorDisclosureLabel(context.value.locale,label.value));
  // Keyed by the locale value, so the label object survives a replaced context.
  const locale = computed(() => context.value.locale);
  const labels = computed(() => ({ resetLabel: locale.value === "zh-CN" ? "无颜色" : "No color" }));
  // One object per locale: the picker rerenders with its inputs, not with every editor state.
  const pickerProps = computed(() => ({ ...labels.value, ...palette }));
  const choice = shallowRef(session.current);
  const recentColors = computed(() => choice.value.recent);
  const paletteVisible = ref(false);
  // Only brush-capable slots expose toggle semantics on the split action.
  const actionState = computed(() => slot.pen === undefined ? plainAction : slot.pen.isActive(context.value.editor) ? pressedAction : releasedAction);
  const editableColor = computed(() => choice.value.color);
  const resetActive = computed(() => choice.value.reset);

  /** @param operation - One synchronous change to the shared color session.
   * @returns Whether the current document accepted the change.
   */
  function change(operation: () => boolean): boolean {
    if (!mounted || state.isTargetCurrent?.() === false || !operation()) return false;
    choice.value = session.current;
    context.value.instance.refreshProductUi();
    return true;
  }

  /** @param value - Live RGB value. @returns Whether the document accepted the preview. */
  function previewColor(value: string): boolean {
    return change(() => session.preview(value));
  }

  /**
   * Restores editor input only when the public picker closed after a choice.
   * Precise editing stays in the picker; its later Escape returns to the trigger.
   * @param editor - Exact editor that accepted the operation.
   * @returns Completion after the public popup state has settled.
   */
  async function finishSelection(editor: ClassicEditorToolbarContributionState["context"]["editor"]): Promise<void> {
    if (!mounted || editor.isDestroyed) return;
    const request = ++focusRequest;
    const doc = editor.view.dom.ownerDocument;
    const origin = doc.activeElement;
    const dialogId = origin?.closest('[role="dialog"]')?.id;
    await nextTick();
    // The picker restores its disclosure on dismissal. Check ownership in the focus frame,
    // after the popup has settled, so a different input can take focus in the meantime.
    const win = doc.defaultView;
    if (win?.requestAnimationFrame) await new Promise<void>(resolve => win.requestAnimationFrame(() => resolve()));
    if (!mounted || editor.isDestroyed || request !== focusRequest || paletteVisible.value ||
      context.value.editor !== editor || !editor.isEditable || state.isTargetCurrent?.() === false) return;
    const current = doc.activeElement;
    const disclosure = dialogId && current?.getAttribute("aria-controls") === dialogId;
    if (current && current !== origin && current !== doc.body && !disclosure) return;
    editor.view.focus();
  }

  /**
   * Commits a quick choice or the end of one precise edit without forcing closure.
   * @param value - Stable color emitted by the public picker.
   * @returns Completion after any popup closure and input restoration.
   */
  async function commitColor(value: string): Promise<void> {
    const editor = context.value.editor;
    // Closing a precise input can emit a final blur commit after Escape. Only
    // a choice begun while open may restore editor input after its own closure.
    const beganWhileOpen = paletteVisible.value;
    if (change(() => session.commit(value)) && beganWhileOpen) await finishSelection(editor);
  }

  /** @returns Completion after removing only this direct color attribute. */
  async function resetColor(): Promise<void> {
    const editor = context.value.editor;
    if (change(() => session.commit(null))) await finishSelection(editor);
  }

  /** @returns Completion after applying the last color or stopping an active pen. */
  async function applyCurrentColor(): Promise<void> {
    const editor = context.value.editor;
    updateOpen(false);
    if (change(session.repeat)) await finishSelection(editor);
  }

  /** @param open - Public ColorPicker state, including its precise editor. */
  function updateOpen(open: boolean): void {
    if (open) focusRequest++;
    paletteVisible.value = open;
    // Numeric channels publish live values. Closing retains the final color too,
    // without requiring a second document mutation or stealing Escape focus.
    if (!open) { session.finish(); choice.value = session.current; }
  }

  return { label, disclosureLabel, labels, palette, pickerProps, actionState, recentColors, paletteVisible, editableColor, resetActive, previewColor, commitColor, resetColor, applyCurrentColor, updateOpen };
}

/**
 * Declares a configured native ColorPicker with its own public floating surface.
 * @param state - Reactive host context.
 * @param target - Text style color slot.
 * @returns Toolbar configuration and the thin document-command adapter.
 */
export function createClassicColorToolbar(state: ClassicEditorToolbarContributionState, target: ClassicEditorColorTarget): ClassicEditorToolbarContribution {
  const controller = useClassicColorToolbar(state, target);
  return {
    items: computed<readonly QuireKitToolbarEntry[]>(() => [{
      value: "palette", kind: "custom", popup: "dialog", renderer: "colorPicker", label: controller.label.value,
      contentRenderer: "colorPalette",
      icon: resolveClassicColorToolbarTarget(target).icon,
      iconAccentColor: controller.editableColor.value, iconEmpty: controller.resetActive.value,
      disabled: !state.context.editor.isEditable, expanded: controller.paletteVisible.value,
      attributes: { "data-color-target": target }
    }]),
    context: controller,
    renderers: { colorPicker: markRaw(ColorControl), colorPalette: markRaw(ColorMenuBody) },
    /** @param event - Color from the palette body; the split button applies its own. @returns Completion of one accepted color command. */
    async execute(event) {
      if (event.payload === null) await controller.resetColor();
      else if (typeof event.payload === "string") await controller.commitColor(event.payload);
    },
    /** @param event - Popup transition owned by the public ColorPicker. */
    openChange(event) { controller.updateOpen(event.expanded); }
  };
}
