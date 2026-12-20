import type { groupQuireTextFragmentsIntoLines } from "@quirekit/layout/pagination";
import { resolveQuireAnchoredObjectReach } from "@quirekit/layout/inline";
import type { QuireLayoutBox } from "../../../types";
import { paragraphBorderLineEnvelope } from "../paragraph-borders";
import { createQuireTextLineSourceFragment } from "../provenance";
import type { QuireMeasuredSourceItemSink } from "../types";

/** Text lines of one box to turn into measured items. */
export interface QuireTextLineMeasuredItemRequest {
  /** Text box owning the lines. */
  readonly box: QuireLayoutBox;
  /** Lines still to measure, in flow order. */
  readonly lines: ReturnType<typeof groupQuireTextFragmentsIntoLines>;
  /** Lines of the box already measured ahead of `lines`. */
  readonly prefixLineCount: number;
  /** Sink receiving one item per line. */
  readonly pushItem: QuireMeasuredSourceItemSink;
}

/**
 * Pushes one measured item per text line of a box.
 *
 * @param request - Box, its lines, the count of lines measured before them and the item sink.
 */
export function pushQuireTextLineMeasuredItems(request: QuireTextLineMeasuredItemRequest): void {
  const { box, lines, prefixLineCount, pushItem } = request;
  // Line ranges cover only the painted text; extend the first/last line to the
  // block's range bounds so the block's node-boundary positions stay inside a
  // page (the page range of a complete block equals the block's range). The
  // shared group enables widow/orphan control when the block splits across pages.
  const pagination = box.pagination;
  const hasGroupPolicy = pagination?.keepTogether === true
    || pagination?.keepWithNext === true
    || pagination?.widows !== undefined
    || pagination?.orphans !== undefined;
  const group = prefixLineCount + lines.length > 1 || hasGroupPolicy ? box.id : undefined;
  // Objects offset from this paragraph go where its first line goes; columns hold that line back when they cannot hold them.
  const reach = prefixLineCount === 0 ? resolveQuireAnchoredObjectReach(box.sourceCapabilities) : 0;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!;
    const [top, bottom] = paragraphBorderLineEnvelope(
      box, line.top, line.bottom, prefixLineCount === 0 && index === 0, index === lines.length - 1
    );
    // A closing page marker alone has no ink to fit below the last printed
    // line. Preserve its line box and caret on the outgoing page.
    const markerOnly = line.breakAfter === "page" && prefixLineCount === 0 && lines.length === 1
      && box.textFragments?.every(fragment => fragment.rect.width === 0 && fragment.text === "");
    const textBottom = markerOnly ? line.top : line.textBottom;
    pushItem(
      `${box.id}:line:${prefixLineCount + index}`,
      {
        from: prefixLineCount === 0 && index === 0 ? box.range.from : line.from,
        to: index === lines.length - 1 ? box.range.to : line.to
      },
      top,
      bottom,
      {
        group,
        ...(pagination?.lineFitsByText === true && bottom === line.bottom && textBottom !== undefined && textBottom < bottom
          ? { pageEndOverhang: bottom - textBottom } : {}),
        ...(line.breakAfter === undefined ? {} : { breakAfter: line.breakAfter }),
        ...(prefixLineCount === 0 && index === 0 ? { ...pagination?.breakBefore === undefined ? {} : { breakBefore: pagination.breakBefore },
          ...reach > 0 ? { anchoredObjectReach: reach } : {} } : {}),
        ...(pagination?.keepTogether === undefined ? {} : { keepTogether: pagination.keepTogether }),
        ...(pagination?.keepWithNext === undefined ? {} : { keepWithNext: pagination.keepWithNext }),
        ...(pagination?.widows === undefined ? {} : { groupWidows: pagination.widows }),
        ...(pagination?.orphans === undefined ? {} : { groupOrphans: pagination.orphans }),
        sourceFragments: [createQuireTextLineSourceFragment(box.id, line)]
      }
    );
  }
}
