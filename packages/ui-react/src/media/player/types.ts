import type {
  createMediaPlayback, QuireKitMediaPlaybackState, QuireKitMediaPlayerProps
} from "@quirekit/ui/shared";
import type { ComponentPropsWithRef } from "react";
import type { QuireIconButtonProps } from "../../button/types";

/** One native audio or video resource with themed playback controls. */
export interface QuireMediaPlayerProps extends QuireKitMediaPlayerProps, Omit<ComponentPropsWithRef<"div">, "children" | "title"> {
  /** A distinct native observation, never an optimistic playback result. */
  onStateChange?: (state: QuireKitMediaPlaybackState) => void;
}

/** Shared controller actions and the last committed snapshot. */
export interface PlaybackControls {
  /** Commands targeting the current native resource. */
  player: ReturnType<typeof createMediaPlayback>;
  /** Current native properties, loading and error state. */
  state: QuireKitMediaPlaybackState;
}

/** Icon control with a visible tooltip. */
export interface PlayerActionProps extends Omit<QuireIconButtonProps, "children"> {
  /** Icon registry name. */
  icon: string;
  /** Emphasize the main audio action. */
  primary?: boolean;
}
