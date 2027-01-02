import type { QuireKitTourFinish, QuireKitTourProps } from "@quirekit/ui/shared";

/** Guided steps with a controlled position. */
export interface QuireTourProps extends QuireKitTourProps {
  /** Receives the requested step; null closes the tour. */
  onStepChange?: ((step: string | null) => void) | undefined;
  /** Receives the reason when the tour ends. */
  onFinish?: ((reason: QuireKitTourFinish) => void) | undefined;
}
