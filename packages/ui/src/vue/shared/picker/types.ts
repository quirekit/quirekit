import type { ComputedRef, Ref } from 'vue';

import type { PickerPresentation } from "../../../components/picker/types";
export type { PickerPresentation } from "../../../components/picker/types";

/** Endpoint identity within one resident range field. */
export type PickerEndpoint = 'start' | 'end';
/** Field presentation shared with the segments inside the anchor, never with fields hosted by the panel. */
export interface PickerFieldContext {
  /** Whether segments accept typing; otherwise the value is a single opening target. */ readonly editable: ComputedRef<boolean>;
  /** Current public visibility. */ readonly open: ComputedRef<boolean>;
  /** Side being edited by a range panel. */ readonly endpoint: ComputedRef<PickerEndpoint | undefined>;
  /** Surface announced by the opening target. */ readonly panelId: ComputedRef<string | undefined>;
}
/** Private surface context; each picker continues to own its value and draft. */
export interface PickerSurfaceContext extends PickerFieldContext {
  /** Resident field container for viewport resolution and outside-interaction guards; excludes popup geometry ownership. */ readonly anchor: Ref<HTMLElement | undefined>;
  /** Whether this opening uses a full-width modal sheet. */ readonly bottom: ComputedRef<boolean>;
  /** Opens from a field interaction, retaining desktop editing focus. */ readonly openField: (event: Event) => void;
  /** Opens from the keyboard and leaves typing keys to editable segments. */ readonly openByKey: (event: KeyboardEvent) => void;
  /** Whether the field can currently open the panel. */ readonly available: ComputedRef<boolean>;
}
/** Private shared root inputs. */
export interface PickerSurfaceProps {
  /** Controlled visibility from the owning picker. */ readonly open: boolean;
  /** Responsive strategy; auto follows the layout viewport. */ readonly presentation?: PickerPresentation | undefined;
  /** Accessible title of the mobile sheet. */ readonly label: string;
  /** Let segments accept typing; the whole field otherwise opens the panel. */ readonly editable?: boolean;
  /** Whether focus and click on editable segments open the picker. */ readonly openOnFocus?: boolean;
  /** Side currently edited by a range panel. */ readonly endpoint?: PickerEndpoint | undefined;
  /** Identity of the panel body, announced by the opening target. */ readonly panelId?: string;
  /** Editing is forbidden for disabled or read-only fields. */ readonly disabled?: boolean;
  /** Panel target for explicit icon/keyboard opening. */ readonly initialFocusEl?: () => HTMLElement | null;
  /** Resident icon target after dismissing an editable field. */ readonly finalFocusEl?: () => HTMLElement | null;
}
