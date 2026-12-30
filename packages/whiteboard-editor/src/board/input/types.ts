import type { Box, Item, Point } from "../model/types";

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

/** Closed selection outline in scene units, relative to its objects. */
export interface SelectionLoop {
  /** Vertices measured from the selection's top left. */
  points: Point[];
  /** Extent of the vertices in the same local coordinates. */
  bounds: Box;
  /** Current object origin used for hit tests between gestures. */
  anchor: Point;
}

/** Sensor state for the two directional nibs. Only aligned samples survive the gesture. */
export interface NibMotion {
  /** Current event time in milliseconds. */ time: number;
  /** Time at the last retained location. */ previous: number;
  /** Hundredths of a CSS pixel per millisecond, bounded to a byte. */ speeds: number[];
  /** Latest stylus bearing in canvas degrees. */ axis?: number;
  /** One direction per retained inclination, absent when tilt is off. */ axes?: number[];
}

/** One pointer's interaction until release or cancellation. */
export interface Drag {
  /** Live angle or proportion lock. */ constrain?: boolean;
  /** Copies made once at the start of an Option drag. */ copies?: Item[];
  /** Delay removing an already-selected item until a Shift click ends. */ toggle?: string;
  /** Grabbed corner or edge. */ handle?: Handle;
  /** Active line control index. */ knot?:number;
  /** Initial scene point. */ start: Point;
  /** Current gesture. */ mode: "draw" | "move" | "resize" | "rotate" | "bend" | "erase" | "marquee";
  /** Keep previous objects when extending a box with Shift. */ additive?: boolean;
  /** Provisional element, with stable identity throughout the gesture. */ item?: Item;
  /** Latest nonzero stylus pressure, including the final move before release. */ pressure?: number;
  /** One physical pressure sample per retained point, absent on touch and mouse. */ pressures?: number[];
  /** Inclination, as a fraction of a right angle. */ tilt?: number;
  /** Inclination samples matching pressure positions. */ tilts?: number[];
  /** Monotonic contact and sample times. Only relative offsets enter the file. */
  clock?: { down: number; now: number; times: number[] };
  /** Optional brush dynamics for a new freehand stroke. */ motion?: NibMotion;
  /** Preview a straight line without losing the raw gesture. */ straight?: boolean;
  /** Only new ink is confined to the cell selected at pen down. */ writingArea?: Box;
  /** Ignore further samples after the first boundary crossing until pen up. */ inkEnded?: boolean;
  /** Kept stroke samples. */ points: Point[];
  /** Whether the drag crossed the CSS click threshold. */ moved: boolean;
  /** Erased element identities. */ removed: Set<string>;
}

export type TracePoint = Point & { time: number; stroke: number };

/** A stabilized laser position with tangent vectors measured per unit chord length. */
export interface LaserKnot extends TracePoint {
  /** Direction when arriving at this position. */ incoming: Point;
  /** Direction when leaving this position. */ outgoing: Point;
  /** A reversal requiring two round caps rather than a shared normal. */ cusp: boolean;
  /** Remaining parameter span in CSS pixels when cutting the oldest cubic. */ trimmedSpan?: number;
}
