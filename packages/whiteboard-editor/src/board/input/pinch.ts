import { zoomAt } from "../model/geometry";
import type { Camera, Point } from "../model/types";

/** @param first - Local position of the first finger. @param second - Local position of the second finger. @returns Gesture center and span in CSS pixels. */
function measure(first: Point, second: Point) {
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y))
  };
}

/**
 * @param camera - Camera when the second finger made contact.
 * @param contacts - The two captured fingers, in local CSS coordinates.
 * @returns A projection valid until either finger lifts.
 */
export function beginPinch(camera: Camera, contacts: ReadonlyMap<number, Point>): () => Camera {
  const [a, b] = contacts.keys();
  const start = measure(contacts.get(a!)!, contacts.get(b!)!);
  // Browsers report each finger separately. Project from the initial pair so neither
  // intermediate events nor a zoom limit can change the scene point held between them.
  return () => {
    const current = measure(contacts.get(a!)!, contacts.get(b!)!);
    const next = zoomAt(camera, start, current.distance / start.distance);
    next.x += current.x - start.x;
    next.y += current.y - start.y;
    return next;
  };
}
