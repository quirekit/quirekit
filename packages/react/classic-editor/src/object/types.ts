/** Localized author copy shared by object actions and font providers. */
export type ClassicLabel = string | { readonly en: string; readonly "zh-CN": string };

/** The actual invocation site is passed through for policy checks. */
export type ClassicInvocation = "contextual-popup" | "menu" | "panel";

/** Object commands keep the host's original identity and payload. */
export interface ClassicAction {
  /** Local command identifier. */ readonly id: string;
  /** Accessible name. */ readonly label: ClassicLabel;
  /** Registered icon key. */ readonly icon?: string | undefined;
}

/** UI projections never store an object index or execute by name. */
export interface ClassicObjectController<Action extends ClassicAction> {
  /** Host language. */ readonly context: { readonly locale: string };
  /** @param action - Exact action. @param source - Invoking surface. @returns Current permissions. */
  resolveActionState(action: Action, source: ClassicInvocation): { canExecute: boolean; active?: boolean } | null;
  /** @param action - Retained command. @param source - Surface. @param payload - Color or reset. @returns Whether handled. */
  execute(action: Action, source: ClassicInvocation, payload?: { value: string | null }): boolean | Promise<boolean>;
}

/** Inputs shared by object surfaces. */
export interface ClassicObjectProps<Action extends ClassicAction> {
  /** Exact-target controller. */ controller: ClassicObjectController<Action>;
  /** Surface where this action is used. */ source?: ClassicInvocation;
  /** Reports the original action's result. */ onExecuted?: (handled: boolean) => void;
  /** Release the active surface and restore focus. */ onRequestClose?: () => void;
}

/** Palette for one exact object. */
export interface ClassicObjectColorProps<Action extends ClassicAction> extends ClassicObjectProps<Action> {
  /** Invoked for both apply and reset. */ action: Action;
  /** The host's current color or mixed-selection state. */ control: { value: string | null; mixed?: boolean };
  /** Whether to initialize the color draft. */ open: boolean;
}

/** Groups in the same order as the host's action projection. */
export interface ClassicObjectMenuProps<Action extends ClassicAction> extends ClassicObjectProps<Action> {
  /** Menu with original action references. */
  control: { id: string; groups: readonly { id: string; label?: ClassicLabel | undefined; items: readonly { action: Action }[] }[] };
}

/** Only names from the reviewed catalog are accepted. */
export interface ClassicEditorIconProps {
  /** Product catalog name. */ name: string;
  /** Color applied only to the accent part. */ accentColor?: string;
  /** Show the product's empty-state mark. */ empty?: boolean;
}
