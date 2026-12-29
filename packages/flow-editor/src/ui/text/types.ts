import type { FlowchartNode, FlowchartEntityField } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
/** Source owner captured before opening a local text draft. */
export interface FlowTextRequest {
  /** Controller identity. */ readonly owner: FlowchartEditor;
  /** Content invalidation version. */ readonly version: number;
  /** Complete node snapshot. */ readonly node: FlowchartNode;
}

/** One controlled draft for all caption commands, independent of the native focus target. */
export interface FlowTextDraft {
  /** Source snapshot with uncommitted changes. */
  readonly node: FlowchartNode;
  /** Inclusive start of the selected UTF-16 range. */
  readonly from: number;
  /** Exclusive end of the selected UTF-16 range. */
  readonly to: number;
  /** Requested size, which may be incomplete while editing. */
  readonly size: string;
  /** Pending text color. */
  readonly color: string;
  /** Pending destination, validated before application. */
  readonly link: string;
  /** Current operation failure for localized rendering. */
  readonly error: string;
  /** An IME session owns this draft until composition ends. */
  readonly composing: boolean;
}

/** Local editing state for a single class or entity node. */
export interface FlowMemberDraft {
  /** Show class sections instead of entity rows. */
  readonly uml: boolean;
  /** Entity or class name. */
  readonly title: string;
  /** Literal class attributes, one per line. */
  readonly attributes: string;
  /** Literal class operations, one per line. */
  readonly operations: string;
  /** Stable row keys survive moving fields and are discarded at commit. */
  readonly fields: readonly (FlowchartEntityField & { readonly localId: number })[];
  /** Last owner failure without changing any input. */
  readonly error: string;
  /** Prevents form submission during native candidate input. */
  readonly composing: boolean;
}
