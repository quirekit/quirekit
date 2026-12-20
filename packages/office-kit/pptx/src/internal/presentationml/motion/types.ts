import type { AnimationStartCondition } from '../animation-builder.ts';

/** A slide-relative motion preset or absolute path data. */
export interface MotionPathGeometry {
  /** Preset name, or M 0 0 followed by absolute line/cubic segments and E. */
  readonly path: string;
  /** Orientation of the preset, towards the right by default. */
  readonly direction?: 'left' | 'right' | 'up' | 'down';
  /** Preset span as a fraction of the page dimensions. */
  readonly distance?: number;
}

/** Timing of a whole-shape motion path. */
export interface MotionPathOptions extends MotionPathGeometry {
  /** Start relative to the previous step. */
  readonly start?: AnimationStartCondition;
  /** Length in milliseconds. */
  readonly durationMs?: number;
  /** Initial wait in milliseconds. */
  readonly delayMs?: number;
}

/** Native motion effect after validating and expanding the geometry. */
export interface MotionEffect extends Pick<MotionPathOptions, 'start' | 'durationMs' | 'delayMs'> {
  /** Distinguishes a motion behavior from a gallery effect. */
  readonly effect: 'motionPath';
  /** Validated absolute path. */
  readonly path: string;
}
