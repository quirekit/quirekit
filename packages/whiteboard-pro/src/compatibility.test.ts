import { expect, it } from "vitest";
import { whiteboardExtensions, WhiteboardExtras } from "@quirekit/whiteboard-editor/extensions";
import * as legacy from "./index";
import { ArtisticBrushes, artisticBrush } from "./brushes";
import { Collaboration, createWhiteboardSocketTransport } from "./collaboration";
import { Workshop } from "./workshop";
import { Conversion } from "./conversion";

it("keeps the five legacy entry points on the same MIT implementations", () => {
  expect(legacy.proExtensions).toBe(whiteboardExtensions);
  expect(legacy.WhiteboardPro).toBe(WhiteboardExtras);
  expect(legacy.ArtisticBrushes).toBe(ArtisticBrushes);
  expect(legacy.artisticBrush).toBe(artisticBrush);
  expect(legacy.Collaboration).toBe(Collaboration);
  expect(legacy.createWhiteboardSocketTransport).toBe(createWhiteboardSocketTransport);
  expect(legacy.Workshop).toBe(Workshop);
  expect(legacy.Conversion).toBe(Conversion);
});
