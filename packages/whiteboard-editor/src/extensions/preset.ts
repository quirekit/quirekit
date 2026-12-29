import { Extension } from "@quirekit/whiteboard-core";
import { StarterKit } from "../board/extensions/preset";
import { ArtisticBrushes } from "./brushes/preset";
import { Collaboration } from "./collaboration/extension";
import { Conversion } from "./conversion/extension";
import { Workshop } from "./workshop/extension";

/** Add to a host preset that already includes Freehand. */
export const WhiteboardExtras = Extension.create({
  name: "whiteboardPro",
  addExtensions: () => [ArtisticBrushes, Collaboration, Conversion, Workshop]
});

/** Install the complete MIT preset once, including all drawing tools and optional services. */
export const whiteboardExtensions: readonly [typeof StarterKit, typeof WhiteboardExtras] = [StarterKit, WhiteboardExtras];
