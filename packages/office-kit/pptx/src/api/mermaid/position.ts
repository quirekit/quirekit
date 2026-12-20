import { emu } from "../units.ts";
import type { Box } from "./types.ts";

/** @param box - Position and extents in CSS pixels. @returns Native coordinates rounded once per final value. */
export function position(box: Box) {
  /** @param n - Pixels at 96 dpi. @returns Rounded Office units. */
  const unit = (n: number) => emu(Math.round(n * 9525));
  return { x: unit(box.x), y: unit(box.y), w: unit(box.width), h: unit(box.height) };
}
