import type { OwnerLocation } from "./types";

/** A valid remote owner is a routing fact; it must not be replaced by opening a local room. */
export class OwnerRouteError extends Error {
  /** @param location - Authenticated small routing hint, with no document body or credential. */
  constructor(readonly location: OwnerLocation) { super("owner-moved"); this.name = "OwnerRouteError"; }
}

/** Durable lease rejection before mutation; the caller retains the original exact attempt. */
export class OwnerFencedError extends Error {
  /** Creates a stable transport-independent owner reason. */
  constructor() { super("authority-fenced"); this.name = "OwnerFencedError"; }
}
