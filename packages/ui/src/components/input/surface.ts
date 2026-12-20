/** Parts inside a field that answer a press themselves. */
const interactive = "button,a,input,textarea,select,label,[role=button],[role=spinbutton],[role=combobox],[contenteditable]";

/** The press fields shared by native and React mouse events. */
export interface FieldSurfacePress {
  /** Pressed button; only the primary one places the caret. */ readonly button: number;
  /** Whether a part inside the field already handled the press. */ readonly defaultPrevented: boolean;
  /** Innermost pressed element. */ readonly target: EventTarget | null;
  /** The field's frame. */ readonly currentTarget: EventTarget | null;
  /** Keeps the browser from moving focus to the page. */ preventDefault(): void;
}

/**
 * Lets the padding and marks of a text field place the caret like its text does, matching the text cursor shown there.
 * @param event - Primary mouse press anywhere inside the field's frame.
 * @param target - Editable part that takes focus.
 */
export function focusFieldSurface(event: FieldSurfacePress, target = "input:not([type=hidden]):not(:disabled)"): void {
  const frame = event.currentTarget as HTMLElement;
  const own = (event.target as Element | null)?.closest(interactive);
  if (event.button !== 0 || event.defaultPrevented || (own && own !== frame && frame.contains(own))) return;
  const field = frame.querySelector<HTMLElement>(target);
  if (!field) return;
  // Without this the browser moves focus to the page after the press.
  event.preventDefault();
  field.focus();
}
