import type { ClassicEditorText } from "../base";
import type { ClassicEditorBehavior } from "../behaviors";
import type { ClassicEditorContributionBase } from "./base";
import type { ClassicEditorActionDefinition } from "./action-catalog";

/**
 * Layout treatment used by one Classic ribbon group.
 * Menu applies to action-only groups; groups containing compound widgets render
 * inline so fields and their Toolbar controls retain the main focus scope.
 */
export type ClassicEditorRibbonGroupPresentation = "inline" | "menu";

/** Semantic target that can reveal one contextual command task. */
export type ClassicEditorCommandTargetKind =
  | "table"
  | "image"
  | "control"
  | "node"
  | "story";

/** Width-budget priority assigned to one command group. */
export type ClassicEditorCommandGroupPriority =
  | "essential"
  | "primary"
  | "secondary";

/**
 * Direct-action row in the top-left product menu.
 *
 * With `menuId` the row joins that named submenu (shared with document
 * services of the same id); without it the row is top-level.
 */
export interface ClassicEditorMenuItemContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "menu-item";
  /** Stable submenu id; omitted for a top-level row. */
  readonly menuId?: string | undefined;
  /** Visible submenu label, required with `menuId`. */
  readonly menuLabel?: ClassicEditorText | undefined;
  /** Visible item label. */
  readonly label: ClassicEditorText;
  /** Compact symbol rendered before the label. */
  readonly icon?: string | undefined;
  /** Shortcut hint shown beside the label. */
  readonly shortcut?: ClassicEditorText | undefined;
  /** Accessible tooltip or shortcut hint. */
  readonly title?: ClassicEditorText | undefined;
  /** Direct typed action executed by the row. */
  readonly action: ClassicEditorActionDefinition;
}

/** Import or export entry backed by a registered document service. */
export interface ClassicEditorDocumentServiceMenuContribution
  extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "document-service";
  /** Stable top-level Import or Export menu id. */
  readonly menuId: string;
  /** Visible top-level menu label. */
  readonly menuLabel: ClassicEditorText;
  /** Icon of the top-level menu row; the first contribution declaring one wins. */
  readonly menuIcon?: string | undefined;
  /** File family shown alongside the service name in the File menu. */
  readonly fileKind?: import("@quirekit/ui").QuireKitFileKind | undefined;
  /** Extensions advertised by this service configuration. */
  readonly suffix?: string | undefined;
  /** Localized scope or data-loss notice visible before invocation. */
  readonly description?: ClassicEditorText | undefined;
  /** Visible file-format label. */
  readonly label: ClassicEditorText;
  /** Registered import/export service id. */
  readonly service: string;
  /** File operation invoked by the menu item. */
  readonly operation: "import" | "export";
  /** Accessible tooltip or format hint. */
  readonly title?: ClassicEditorText | undefined;
}

/** Product ribbon tab declaration. */
export interface ClassicEditorRibbonTabContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "ribbon-tab";
  /** Visible tab label. */
  readonly label: ClassicEditorText;
  /** Structured target kinds that reveal this contextual tab; omit for an ordinary tab. */
  readonly contextualFor?: readonly ClassicEditorCommandTargetKind[] | undefined;
}

/** Product ribbon group declaration. */
export interface ClassicEditorRibbonGroupContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "ribbon-group";
  /** Ribbon tab that owns the group. */
  readonly tabId: string;
  /** Visible group label. */
  readonly label: ClassicEditorText;
  /** Group layout treatment. Defaults to directly rendered inline controls. */
  readonly presentation?: ClassicEditorRibbonGroupPresentation | undefined;
  /** Icon shown by a compound menu trigger. */
  readonly icon?: string | undefined;
  /** Width-budget priority used before moving the group into discoverable overflow. */
  readonly priority?: ClassicEditorCommandGroupPriority | undefined;
}

/** Shared visual fields for a ribbon or compact-toolbar control. */
export interface ClassicEditorControlPresentationContribution extends ClassicEditorContributionBase {
  /** Visible control label. */
  readonly label: ClassicEditorText;
  /** Compact symbol rendered before the label. */
  readonly icon?: string | undefined;
  /** Accessible tooltip. */
  readonly title?: ClassicEditorText | undefined;
  /** Visible control treatment. Defaults to compact icon presentation. */
  readonly presentation?: "icon" | "icon-label" | "label" | undefined;
  /** Interaction semantics; omitted controls infer toggle only when isActive is declared. */
  readonly interaction?: "action" | "toggle" | "disclosure" | undefined;
  /** Desktop ribbon placement: beside the other buttons while there is room by default, or `always` in "more". */
  readonly collapse?: "always" | undefined;
}

/** Direct action control that never accepts a behavior or action string. */
export interface ClassicEditorActionControlContribution
  extends ClassicEditorControlPresentationContribution {
  /** Direct typed action executed by the owning product surface. */
  readonly action: ClassicEditorActionDefinition;
}

/** Control contribution accepted by shared presentational helpers. */
export type ClassicEditorControlContribution =
  | ClassicEditorRibbonControlContribution
  | ClassicEditorActionControlContribution;

/** Behavior-backed control rendered inside a ribbon group. */
export interface ClassicEditorRibbonControlContribution extends ClassicEditorControlPresentationContribution {
  /** Contribution discriminator. */
  readonly kind: "ribbon-control";
  /** Typed behavior executed by the control. */
  readonly behavior: ClassicEditorBehavior;
  /** Ribbon group that owns the control. */
  readonly groupId: string;
}

/** Ribbon action projected from one direct typed action definition. */
export interface ClassicEditorActionRibbonControlContribution
  extends ClassicEditorActionControlContribution {
  /** Contribution discriminator. */
  readonly kind: "ribbon-action-control";
  /** Ribbon group that owns the control. */
  readonly groupId: string;
}

/** Compact-toolbar action projected from one direct typed action definition. */
export interface ClassicEditorActionToolbarControlContribution
  extends ClassicEditorActionControlContribution {
  /** Contribution discriminator. */
  readonly kind: "toolbar-action-control";
}
