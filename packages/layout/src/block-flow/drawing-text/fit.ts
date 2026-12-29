import { clipQuireDrawingTextLayout } from "./clip";
import type { QuireDrawingTextFrameGeometry, QuireDrawingTextLayoutBox, QuireDrawingTextLayoutOptions } from "./types";

/**
 * Measures a story and derives the inner frame used by placement and painting.
 *
 * @param options - Authored size, sizing policy, and local story measurer.
 * @returns Story layout bounded by the accepted text frame.
 */
export function layoutQuireDrawingText<Layout extends QuireDrawingTextLayoutBox>(
  options: QuireDrawingTextLayoutOptions<Layout>
): Layout {
  const { measure, sizing } = options;
  const preserve = sizing === "fixed-frame" && options.preserveInlineExtent === true;
  const unwrapped = preserve || sizing === "fit-frame" || sizing === "width" || sizing === "width-and-height";
  const limit = sizing === "width-and-height" ? options.maxWidth ?? Infinity : Infinity;
  let width = sizing === "fit-frame" ? 1_000_000_000 : Math.min(options.width, limit);
  let story = measure(width, unwrapped);
  let height = options.height;

  if (sizing === "fit-frame") {
    // Centering and end alignment need the natural width before affine projection.
    width = measureNaturalWidth(story);
    story = measure(width, unwrapped);
    height = Math.max(1, story.rect.height);
  } else if (sizing === "width") {
    // An empty story has no line to follow and keeps the authored width.
    const natural = measureNaturalWidth(story);
    if (natural > 1.01) {
      width = natural;
      story = measure(width, true);
      // Paragraph indents, tabs and tables can end past the longest line.
      const end = measureInlineEnd(story);
      if (end > width + 0.01) {
        width = end;
        story = measure(width, true);
      }
    }
    story = clipQuireDrawingTextLayout(story, story.rect.y + height);
  } else if (sizing === "fixed-frame") {
    // Explicitly unwrapped labels can extend beyond their shape. Remeasure
    // only on overflow so shorter rows retain their paragraph alignment.
    if (preserve) {
      const natural = measureNaturalWidth(story);
      if (natural > width + 0.01) {
        width = natural;
        story = measure(width, true);
      }
    }
    story = clipQuireDrawingTextLayout(story, story.rect.y + height);
  } else {
    if (sizing === "width-and-height") {
      // Align shorter rows after measuring natural width. The owner constrains
      // the final measure even when the authored frame exceeds its flow.
      let requiredWidth = measureInlineEnd(story);
      if (requiredWidth > width && requiredWidth <= limit) {
        width = requiredWidth;
        story = measure(width, true);
        requiredWidth = measureInlineEnd(story);
      }
      width = Math.min(limit, Math.max(width, requiredWidth));
      if (requiredWidth > limit) story = measure(width, false);
    }
    // The last width pass owns line breaks and paragraph spacing. A floating
    // auto-fit frame may be much taller in the file than its current text.
    height = options.allowHeightShrink && story.rect.height > 0
      ? story.rect.height : Math.max(height, story.rect.height);
  }
  return { ...story, rect: { ...story.rect, width, height } };
}

/**
 * Derives an automatic frame from the final story, including any field reflow.
 * @param layout - Measured text in frame-local coordinates.
 * @param insets - Distances from the drawing edges to the text.
 * @param fitLabel - Whether a start-aligned label may shrink horizontally.
 * @returns The inner size and the matching outer drawing extent in CSS pixels.
 */
export function resolveQuireDrawingTextSize(
  layout: QuireDrawingTextLayoutBox,
  insets: QuireDrawingTextFrameGeometry["insets"],
  fitLabel = false
) {
  const { x, width: available, height } = layout.rect;
  const first = fitLabel && layout.children?.length === 1 && layout.children[0]?.textFragments?.[0];
  const width = first && Math.abs(first.rect.x - x) <= 0.01 ? measureInlineEnd(layout, 0) || available : available;
  return {
    width, height,
    frameExtent: { width: width + insets.left + insets.right, height: height + insets.top + insets.bottom }
  };
}

/**
 * Reads complete measured line widths, including spaces and empty-line advances.
 * @param layout - Unwrapped story measured with real font metrics.
 * @returns Natural width for a second, aligned layout pass.
 */
function measureNaturalWidth(layout: QuireDrawingTextLayoutBox): number {
  let width = 1;
  const lines = new Map<number, { left: number; right: number }>();
  visitDrawingTextBlocks(layout, box => {
    for (const fragment of box.textFragments ?? []) {
      const line = lines.get(fragment.rect.y) ?? { left: Infinity, right: -Infinity };
      line.left = Math.min(line.left, fragment.rect.x);
      line.right = Math.max(line.right, fragment.rect.x + fragment.rect.width);
      lines.set(fragment.rect.y, line);
    }
  });
  for (const line of lines.values()) width = Math.max(width, line.right - line.left);
  // Keep edge glyphs when translating a large measurement origin to local space.
  return width + 0.01;
}

/**
 * Measures the physical end of an unwrapped story at its current width.
 *
 * @param layout - Story layout with its resolved alignment, tabs and text indents.
 * @param minimum - Reserved width, zero for a label that can shrink.
 * @returns Inner width containing the laid-out text and inline content.
 */
function measureInlineEnd(layout: QuireDrawingTextLayoutBox, minimum = layout.rect.width): number {
  let end = layout.rect.x + minimum;
  visitDrawingTextBlocks(layout, box => {
    for (const fragment of box.textFragments ?? []) {
      end = Math.max(end, fragment.rect.x + fragment.rect.width);
    }
    if (box.table !== undefined) end = Math.max(end, box.table.rect.x + box.table.rect.width);
  });
  return end - layout.rect.x;
}

/**
 * Walks blocks measured in the drawing's coordinate system.
 * @param box - Current measured block.
 * @param visit - Reads shape-local geometry from each block.
 */
function visitDrawingTextBlocks(
  box: QuireDrawingTextLayoutBox,
  visit: (box: QuireDrawingTextLayoutBox) => void
): void {
  visit(box);
  for (const child of box.children ?? []) visitDrawingTextBlocks(child, visit);
}
