import type { QuireKitSelectItem } from "@quirekit/ui/shared";

/** Product-localized copy for the shared border editor. */
export interface EditorUIBorderLabels {
  /** Settings heading. */ readonly heading: string;
  /** Style field label. */ readonly style: string;
  /** Accessible style control name. */ readonly styleControl: string;
  /** Width field label. */ readonly points: string;
  /** Accessible width control name. */ readonly width: string;
  /** Invalid width message. */ readonly widthError: string;
  /** Color field label. */ readonly color: string;
  /** Accessible color dialog name. */ readonly colorControl: string;
  /** Color reset label. */ readonly colorReset: string;
  /** Product-owned scope hint. */ readonly hint: string;
}
/** Presentation-only border panel shared by editor engines. */
export interface EditorUITableBorderPanelProps {
  /** Accessible topology group label. */ readonly label: string;
  /** Exact product actions, including truthful disabled reasons. */ readonly items: readonly {
    /** Opaque action identifier. */ readonly value: string;
    /** Localized action text. */ readonly label: string;
    /** Registered icon. */ readonly icon?: string;
    /** Action unavailable. */ readonly disabled?: boolean;
    /** Localized reason when unavailable. */ readonly reason?: string;
  }[];
  /** Current style, blank for mixed. */ readonly styleValue: string;
  /** Product-supported style choices. */ readonly styles: readonly QuireKitSelectItem[];
  /** Immediate numeric input draft. */ readonly widthValue: string;
  /** Invalid width draft disables topology. */ readonly widthInvalid: boolean;
  /** Current or last visible color. */ readonly colorValue: string;
  /** Explicit automatic/reset color state. */ readonly colorResetActive?: boolean;
  /** Style action availability. */ readonly styleDisabled?: boolean;
  /** Width action availability. */ readonly widthDisabled?: boolean;
  /** Color action availability. */ readonly colorDisabled?: boolean;
  /** Overlay root owned by the product. */ readonly portalTarget?: string | HTMLElement;
  /** Nested popup ownership attributes. */ readonly contentAttributes?: Readonly<Record<`data-${string}`, string | number | boolean | undefined>>;
  /** Localized presentation copy. */ readonly labels: EditorUIBorderLabels;
}
/** Pending width intent tied to a product selection lifetime. */
export interface EditorUIBorderWidthInput {
  /** Replaces the batch or cancels invalid input. @param value - Immediate draft. */ schedule(value: string): void;
  /** Commits one still-current batch. @returns Commit completion. */ flush(): Promise<void>;
  /** Drops timers and retained input on teardown or target drift. */ cancel(): void;
}
