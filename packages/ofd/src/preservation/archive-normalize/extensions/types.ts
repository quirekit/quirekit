import type { OFDBox } from "../../../model/types";

/** Local extension input for a host that understands the producer. None of the markup is executed. */
export interface OFDArchiveExtension {
  /** Declared producer. */
  readonly application: string;
  /** Original extension element XML. */
  readonly xml: string;
  /** Referenced standard object. */
  readonly refId: string;
  /** Target kind in the physical page. */
  readonly target: string;
  /** Target page entry. */
  readonly pagePath: string;
  /** Copies of local ExtendData payloads in source order. */
  readonly data: readonly Uint8Array[];
}

/** A static effect relative to the target's paint order. Coordinates are page millimetres. */
export interface OFDArchivePaint {
  /** Insert immediately before or after the target. */
  readonly position: "before" | "after";
  /** Positive area in page coordinates. */
  readonly boundary: OFDBox;
  /** Device RGB fill, exclusive with an image. */
  readonly color?: readonly [number, number, number];
  /** Optional local vector path filled with the supplied color, relative to the boundary. */
  readonly commands?: readonly import("../../../model/types").OFDPathCommand[];
  /** Complete PNG or JPEG, exclusive with a solid color. */
  readonly image?: Uint8Array;
  /** Opacity as an OFD byte. */
  readonly alpha?: number;
}
