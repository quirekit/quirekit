import { connectAnchor, type QuireKitAnchorItem } from "@quirekit/ui/shared";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { QuireAnchorProps } from "./types";

/** @param props - Current heading and destinations. @returns Native links in document order. */
function AnchorList(props: {
  items: readonly QuireKitAnchorItem[]; active: string; navigate: (item: QuireKitAnchorItem, event: MouseEvent) => void;
}) {
  const { items, active, navigate } = props;
  return <ol className="qk-anchor__list">
    {items.map(item => <li key={item.id} className="qk-anchor__item">
      <a href={"#" + encodeURIComponent(item.id)}
        className={cx("qk-anchor__link", item.id === active && "qk-anchor__link--current")}
        aria-current={item.id === active ? "location" : undefined} onClick={event => navigate(item, event.nativeEvent)}>
        {item.label}
      </a>
      {!!item.children?.length && <div className="qk-anchor__children">
        <AnchorList items={item.children} active={active} navigate={navigate} />
      </div>}
    </li>)}
  </ol>;
}

/** @param props - Document hierarchy, scrolling and history policy. @returns A named navigation landmark when headings exist. */
export const QuireAnchor = /* @__PURE__ */ withRef(function QuireAnchor(props: QuireAnchorProps) {
  const {
    items, title, ariaLabel, scrollContainer, offset = 16, behavior = "smooth", history = "push",
    onChange, onNavigate, className, ...root
  } = props;
  const text = useQuireKitMessages("anchor");
  const [active, setActive] = useState("");
  const change = useRef(onChange);
  const controller = useRef<ReturnType<typeof connectAnchor> | null>(null);
  useLayoutEffect(() => { change.current = onChange; }, [onChange]);

  // Resolve scroll containers after sibling refs are attached and keep the same observer through item updates.
  useEffect(() => {
    const options = { items, scrollContainer, offset, behavior, history };
    if (controller.current) controller.current.update(options);
    else controller.current = connectAnchor(options, id => {
      setActive(id);
      change.current?.(id);
    });
  }, [items, scrollContainer, offset, behavior, history]);
  useEffect(() => () => {
    controller.current?.destroy();
    controller.current = null;
  }, []);

  /** @param item - Original destination. @param event - Native click offered to the consumer first. */
  function navigate(item: QuireKitAnchorItem, event: MouseEvent): void {
    onNavigate?.(item, event);
    controller.current?.navigate(item, event);
  }

  if (!items.length) return null;
  return <nav {...root} className={cx("qk-anchor", className)} aria-label={root["aria-label"] ?? ariaLabel ?? title ?? text.label}>
    {title && <p className="qk-anchor__title">{title}</p>}
    <AnchorList items={items} active={active} navigate={navigate} />
  </nav>;
});
