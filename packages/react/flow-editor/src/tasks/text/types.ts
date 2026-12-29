import type { FlowTextRequest, createFlowTextTarget } from "@quirekit/flow-editor/controls";

/** A single captured node task and its live owner guards. */
export interface FlowTextPanelProps {
  /** Current language for labels and failures. */
  locale: string;
  /** Captured source revision and selection. */
  request: FlowTextRequest;
  /** Revalidates the captured node before a single mutation. */
  target: ReturnType<typeof createFlowTextTarget>;
  /** Closes this dialog without committing another mutation. */
  close: () => void;
}
