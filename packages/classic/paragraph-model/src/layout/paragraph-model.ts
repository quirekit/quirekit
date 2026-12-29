import {
  resolveWordParagraphBlockSpacing,
  resolveWordParagraphFormatting,
  resolveWordParagraphIndentation,
  resolveWordParagraphLineMetrics
} from "../model";
import { resolveWordParagraphJustifySoftBreaks, resolveWordParagraphSplitPageBreakMark } from "../compatibility/model";
import type { WordParagraphFormatting, WordParagraphIndentation } from "../types";
import type { WordParagraphIndentationPitch, WordParagraphModelSemantics } from "./types";
import { isWordFramedIndentation, resolveWordFrameInterval } from "./frame";

const cssPixelsPerTwip = 1 / 15;

/**
 * Creates Word paragraph semantics for a layout engine's paragraph model.
 *
 * Twip conversion happens here so the engine only receives CSS pixels.
 *
 * @returns Paragraph semantics backed by Word paragraph measurement rules.
 */
export function createWordParagraphModelSemantics(): WordParagraphModelSemantics {
  return {
    nodeIndentation: (node) => resolveWordParagraphFormatting(node.attrs.wordParagraph).indentation,
    resolveIndentation(indentation, characterPitch, characterGrid, containerWidth) {
      // A framed paragraph is indented inside its frame, whose interval narrows the flow.
      const framed = isWordFramedIndentation(indentation) ? indentation : undefined;
      const interval = framed === undefined || containerWidth === undefined ? undefined
        : framed.frame.horizontal.offset !== undefined && framed.frame.horizontal.width === undefined
          ? { start: framed.frame.horizontal.offset, width: containerWidth - framed.frame.horizontal.offset }
          : resolveWordFrameInterval(framed.frame, containerWidth);
      const source = (framed?.base ?? indentation) as WordParagraphIndentation;
      const sidePitch = (indentation as WordParagraphIndentationPitch | null)?.sideCharacterPitch ?? characterPitch;
      /** @param pitch - Character size in CSS pixels. @returns Pitch on the character grid in twips. */
      const onGrid = (pitch: number): number => Math.max(0, pitch + (characterGrid?.spacing ?? 0)) / cssPixelsPerTwip;
      const resolved = resolveWordParagraphIndentation(source, onGrid(characterPitch), onGrid(sidePitch));
      // Relative indents follow paragraph typography before strict cells snap the
      // resulting distance. Absolute source lengths retain their explicit position.
      /** @param value - Resolved twips. @param relative - Whether source uses characters. @returns CSS pixel indent. */
      const project = (value: number, relative: boolean): number => {
        const pixels = value * cssPixelsPerTwip;
        return relative && characterGrid?.mode === "cells"
          ? Math.round(pixels / characterGrid.pitch) * characterGrid.pitch : pixels;
      };
      return {
        start: project(resolved.startTwips, source?.start?.unit === "character") + (interval?.start ?? 0),
        end: project(resolved.endTwips, source?.end?.unit === "character")
          + (interval === undefined ? 0 : containerWidth! - interval.start - interval.width),
        firstLine: project(resolved.firstLineTwips, source?.firstLine?.unit === "character")
      };
    },
    justifySoftBreaks: (doc) => resolveWordParagraphJustifySoftBreaks(doc.attrs.wordParagraphCompatibility),
    splitPageBreakMark: (doc) => resolveWordParagraphSplitPageBreakMark(doc.attrs.wordParagraphCompatibility),
    lineMetrics: (formatting, naturalLineHeight, naturalBaselineOffset) => resolveWordParagraphLineMetrics(
      (formatting.token as WordParagraphFormatting).spacing.line, naturalLineHeight, naturalBaselineOffset
    ),
    blockSpacing: (formatting, gridLinePitch) =>
      resolveWordParagraphBlockSpacing((formatting.token as WordParagraphFormatting).spacing, gridLinePitch)
  };
}
