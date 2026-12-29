import { Fragment, useEffect, useMemo, useState } from "react";
import { QuireButton, QuireImage, QuireImagePreview } from "@quirekit/ui-react";
import { bindChatReviewImages, chatReviewImages, type AiChatImage, type AiChatLocale } from "@quirekit/ai-chat/session";
import type { QuireDocumentObjectChange } from "@quirekit/ai-runtime";

/** @param props - Objects in one change and the image resolver for this document. @returns Ordered comparison thumbnails and gallery. */
export function ReviewImages({ objects, locale, resolve }: {
  objects: readonly QuireDocumentObjectChange[]; locale: AiChatLocale; resolve: Parameters<typeof bindChatReviewImages>[1];
}) {
  const [loaded, update] = useState<{ objects:typeof objects; resolve:typeof resolve; images:ReadonlyMap<string, AiChatImage> }>();
  useEffect(() => bindChatReviewImages(objects, resolve, images => update({ objects, resolve, images })), [objects, resolve]);
  const gallery = useMemo(() => chatReviewImages(objects,
    loaded?.objects === objects && loaded.resolve === resolve ? loaded.images : new Map(), locale), [loaded, objects, resolve, locale]);
  return <QuireImagePreview items={gallery.items}>{({open}) =>
    <div className="qk-ai-review__objects">
      {gallery.rows.map((row, index) => <div key={index} className="qk-ai-review__object" data-kind={row.kind}>
        {row.label && <span className="qk-ai-review__where">{row.label}</span>}
        <div className="qk-ai-review__images">
          {row.sides.map(item => <Fragment key={item.side}>
            {item.arrow && <span className="qk-ai-review__arrow" aria-hidden="true">→</span>}
            <figure className="qk-ai-review__figure" data-side={item.side}>
              {item.src !== undefined ? <QuireButton variant="text" block className="qk-ai-review__thumb"
                aria-label={item.view} onClick={() => open(item.position)}>
                <QuireImage src={item.src} alt={item.title} width="100%" height={120} fit="contain" loading="eager"/>
              </QuireButton> : <div className="qk-ai-review__placeholder"/>}
              <figcaption className="qk-ai-review__caption">{item.caption}</figcaption>
            </figure>
          </Fragment>)}
        </div>
      </div>)}
    </div>}
  </QuireImagePreview>;
}
