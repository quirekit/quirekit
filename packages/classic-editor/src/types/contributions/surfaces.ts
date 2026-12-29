import type { ClassicEditorComponent, ClassicEditorText } from "../base";
import type { ClassicEditorRenderContext } from "../context";
import type { ClassicEditorContributionBase } from "./base";
import type { QuireRect } from "@quirekit/renderer";
import type { ClassicEditorToolbarContributionFactory } from "./toolbar";

/** Framework-neutral mounted content returned by an interactive contribution. */
export interface ClassicEditorMountedRenderable<Context = ClassicEditorRenderContext> {
  /** DOM node or text appended to the contribution host. */
  readonly element: Node | string | null;
  /**
   * Refreshes retained mounted content from the latest product context.
   *
   * @param context - Latest mounted product render context.
   */
  update?(context: Context): void;
  /** Releases framework roots, listeners, and other mounted resources. */
  destroy(): void;
}

/** Compound feature controls rendered as individual public Toolbar entries inside a named ribbon group. */
export interface ClassicEditorRibbonWidgetContribution
  extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "ribbon-widget";
  /** Ribbon group that owns the widget placement. */
  readonly groupId: string;
  /** Creates the retained reactive feature configuration in a Vue setup lifecycle. */
  readonly toolbar: ClassicEditorToolbarContributionFactory;
}

/** Always-mounted extension UI associated with the editable workspace. */
export interface ClassicEditorWorkspaceWidgetContribution
  extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "workspace-widget";
  /**
   * Mounts renderless or floating workspace UI with an explicit lifecycle.
   *
   * Workspace widgets remain mounted across ribbon-tab changes. They must not
   * claim document layout space and should return `null` while inactive.
   *
   * @param context - Mounted product render context.
   * @returns Controller retained until omission or shell teardown.
   */
  mount(context: ClassicEditorRenderContext): ClassicEditorMountedRenderable;
}

/** Safe render value accepted by product contribution hosts. */
export type ClassicEditorRenderable =
  | Node
  | string
  | null
  | ClassicEditorMountedRenderable;

/** Vertical-scroll authority used by a persistent sidebar panel. */
export type ClassicEditorSidebarPanelScrollOwner = "panel" | "workspace";

/** Sidebar panel rendered in a product-owned side region. */
export interface ClassicEditorSidebarPanelContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "sidebar-panel";
  /** Side region that owns the panel. */
  readonly side: "left" | "right";
  /** Visible panel title. */
  readonly label: ClassicEditorText;
  /** Show a persistent right-side launcher for this panel alongside the document. */
  readonly showInRail?: boolean | undefined;
  /** Icon catalog name shown by the reveal control while this side is collapsed. */
  readonly icon?: string | undefined;
  /**
   * Vertical-scroll authority for a right-side panel.
   *
   * `panel` keeps an independent inspector outside the document viewport.
   * `workspace` places a document companion beside the page inside the shared
   * workspace scroller. Left-side panels always resolve to `panel`.
   */
  readonly scrollOwner?: ClassicEditorSidebarPanelScrollOwner | undefined;
  /**
   * Whether a `workspace` panel becomes a 28-pixel strip where the window has no room for it beside the page.
   * The product root then has `data-companion="marks"`, and the panel shows marks instead of its cards.
   */
  readonly marksWhenNarrow?: boolean | undefined;
  /** Panel chrome treatment. Bare panels own their heading, padding, and scrolling. */
  readonly presentation?: "default" | "bare" | undefined;
  /** A right panel with its own responsive presentation keeps its open state across shell breakpoints. */
  readonly preserveOnResize?: boolean | undefined;
  /**
   * Renders panel content.
   *
   * @param context - Mounted product render context.
   * @returns DOM content or a mounted lifecycle for framework-backed content.
   */
  render(context: ClassicEditorRenderContext): ClassicEditorRenderable;
}

/** One extension-owned section composed inside the global-settings inspector. */
export interface ClassicEditorGlobalSettingsSectionContribution
  extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "global-settings-section";
  /** Visible section title. */
  readonly label: ClassicEditorText;
  /** Optional supporting copy below the section title. */
  readonly description?: ClassicEditorText | undefined;
  /** Vue component rendered inside the product-owned Inspector section. */
  readonly component: ClassicEditorComponent;
  /** Feature-owned immutable component inputs. */
  readonly props?: Readonly<Record<string, unknown>> | undefined;
}

/** Status bar item rendered at the bottom of the product shell. */
export interface ClassicEditorStatusItemContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "status-item";
  /**
   * Renders the status value; plain values are rebuilt on every refresh, while a
   * mounted value is kept and only updated until the item is no longer visible.
   *
   * @param context - Mounted product render context.
   * @returns DOM node, text, null, or a mounted lifecycle for framework-backed content.
   */
  render(context: ClassicEditorRenderContext): ClassicEditorRenderable;
}

/** Lifecycle returned by an interactive ruler contribution. */
export interface ClassicEditorRulerController {
  /**
   * Refreshes geometry or selection-derived state.
   *
   * @param context - Latest mounted product context.
   */
  update?(context: ClassicEditorRenderContext): void;
  /** Releases pointer, observer, and DOM resources. */
  destroy(): void;
}

/** Product-owned DOM authority supplied to a ruler plugin. */
export interface ClassicEditorRulerMountContext extends ClassicEditorRenderContext {
  /** Ruler contribution host above the scrolling workspace. */
  readonly host: HTMLElement;
  /** Single product-owned scrolling viewport. */
  readonly workspaceViewport: HTMLElement;
  /** Mounted View host aligned with the ruler. */
  readonly viewMount: HTMLElement;
  /**
   * Reads physical paper independently of the mounted page window.
   * @param clientY - Caret ordinate in client CSS pixels, including offscreen positions.
   * @returns Containing sheet in client CSS pixels, or undefined before geometry is available.
   */
  readonly readPageRect?: ((clientY: number) => QuireRect | undefined) | undefined;
}

/** Interactive horizontal ruler contributed through the product registry. */
export interface ClassicEditorRulerContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "ruler";
  /**
   * Mounts ruler DOM and pointer behavior.
   *
   * @param context - Product, editor, and workspace authorities.
   * @returns Controller retained for refresh and destruction.
   */
  mount(context: ClassicEditorRulerMountContext): ClassicEditorRulerController;
}

/** Dialog or floating-surface entry registered by a product plugin. */
export interface ClassicEditorDialogContribution extends ClassicEditorContributionBase {
  /** Contribution discriminator. */
  readonly kind: "dialog";
  /** Visible dialog label. */
  readonly label: ClassicEditorText;
  /**
   * Opens the dialog through plugin-owned DOM or application integration.
   *
   * @param context - Mounted product render context.
   */
  open(context: ClassicEditorRenderContext): void;
}
