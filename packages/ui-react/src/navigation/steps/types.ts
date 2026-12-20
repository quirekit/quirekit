import type { QuireKitStepsProps, StepsActions, StepsItemContext } from "@quirekit/ui/shared";
import type { HTMLAttributes, ReactNode, Ref } from "react";

/** React step sequence, keeping business state outside the indicator and content. */
export interface QuireStepsProps extends Omit<QuireKitStepsProps, "modelValue">,
  Omit<HTMLAttributes<HTMLDivElement>, "children" | "defaultValue" | "onInvalid"> {
  /** Current zero-based step or the completion position. */
  value?: number;
  /** Requested position. */
  onValueChange?: (index: number) => void;
  /** Called when the accepted state enters completion, excluding initial mount. */
  onComplete?: () => void;
  /** Current step rejected by synchronous validation. */
  onInvalid?: (index: number) => void;
  /** Commands and availability using the same navigation rules as the action row. */
  ref?: Ref<StepsActions>;
  /** Static mark inside each title button. */
  renderIndicator?: (context: StepsItemContext) => ReactNode;
  /** Persistent step body, hidden when inactive. */
  renderContent?: (context: StepsItemContext) => ReactNode;
  /** Final view once the process reaches the completion position. */
  completed?: ReactNode;
  /** Host-arranged actions. */
  renderActions?: (actions: StepsActions) => ReactNode;
}
