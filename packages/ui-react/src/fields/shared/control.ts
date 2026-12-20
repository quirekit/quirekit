import { useFieldContext } from "@ark-ui/react/field";
import { createContext, useContext, useEffect, useRef, type RefObject } from "react";

export const FieldLabel = createContext<string | undefined>(undefined);

/** @returns The nearest QuireField's accessible text and optional Ark association. */
export function useControl() {
  const field = useFieldContext();
  const label = useContext(FieldLabel);
  return { field, label, input: field?.getInputProps() };
}

/**
 * Restore local defaults only after the owner form accepts its reset event.
 * @param element - Mounted field or a wrapper inside the form.
 * @param form - Explicit form association, if present.
 * @param restore - Callback for an accepted reset.
 * @returns A flag for ignoring nested controls that independently report a form reset.
 */
export function useNativeReset(element: RefObject<HTMLElement | null>, form: string | undefined, restore?: () => void) {
  const resetting = useRef(false);
  const latest = useRef(restore);
  useEffect(() => { latest.current = restore; }, [restore]);
  useEffect(() => {
    const root = element.current;
    if (!root) return;
    // Explicit owners may be mounted later or replaced while the control remains live.
    const owner = form ? root.getRootNode() : root.closest("form");
    if (!owner || form === "") return;
    let active = true;
    /** @param current - Mounted field. @returns Owner at dispatch and again after application reset listeners. */
    function associatedForm(current: HTMLElement) {
      if (!form) return current.closest("form");
      const tree = current.getRootNode();
      return "getElementById" in tree ? (tree as Document | ShadowRoot).getElementById(form) : null;
    }
    /** @param event - Cancelable native reset. */
    function reset(event: Event) {
      const current = element.current;
      if (!current || (form && (event.target as Element)?.id !== form)) return;
      const target = associatedForm(current);
      if (!target) return;
      resetting.current = true;
      queueMicrotask(() => {
        // Ark can queue item-level changes from its own reset handler. These
        // should never be interpreted as user clicks on individual choices.
        queueMicrotask(() => { resetting.current = false; });
        if (active && !event.defaultPrevented && element.current === current && target === associatedForm(current)) {
          latest.current?.();
        }
      });
    }
    owner.addEventListener("reset", reset, true);
    return () => { active = false; owner.removeEventListener("reset", reset, true); };
  }, [element, form]);
  return resetting;
}
