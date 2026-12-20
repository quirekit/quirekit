import { Avatar } from "@ark-ui/react/avatar";
import { avatarFallback } from "@quirekit/ui/shared";
import { Fragment } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { QuireAvatarGroupProps, QuireAvatarProps } from "./types";

/** @param props - Identity, image and availability. @returns An accessible avatar with an Ark image fallback. */
export const QuireAvatar = /* @__PURE__ */ withRef(function QuireAvatar({ name, src, fallback = avatarFallback(name), size = "md", shape = "circle",
  status = "none", loading = "lazy", renderFallback, renderStatus, onStatusChange, className, ...rest }: QuireAvatarProps) {
  const text = useQuireKitMessages("avatar");
  return <span {...rest} className={cx("qk-avatar", "qk-avatar--" + size, "qk-avatar--" + shape, className)}
    role="img" aria-label={status === "none" ? name : text.withStatus(name, text[status])}>
    <Avatar.Root className="qk-avatar__surface" onStatusChange={onStatusChange}>
      <Avatar.Fallback className="qk-avatar__fallback" aria-hidden="true"
        data-single-glyph={Array.from(fallback).length === 1 ? "" : undefined}>
        {renderFallback ? renderFallback({ name, fallback }) : fallback}
      </Avatar.Fallback>
      {/* Keep the image measurable for lazy loading. Ark's data-state hides pending pixels. */}
      {src && <Avatar.Image className="qk-avatar__image" hidden={false} aria-hidden="true" src={src} alt="" loading={loading} />}
    </Avatar.Root>
    {status !== "none" && (renderStatus ? renderStatus({ status, label: text[status] })
      : <span className={"qk-avatar__status qk-avatar__status--" + status} aria-hidden="true" />)}
  </span>;
});

/** @param props - Ordered people and overflow policy. @returns A labelled group of visible avatars. */
export const QuireAvatarGroup = /* @__PURE__ */ withRef(function QuireAvatarGroup({ items, max = 4, size = "md", label, renderItem, renderOverflow,
  className, ...rest }: QuireAvatarGroupProps) {
  const text = useQuireKitMessages("avatar");
  const visible = items.slice(0, Math.max(0, max));
  const count = items.length - visible.length;
  return <div {...rest} className={cx("qk-avatar-group", className)} role="group" aria-label={label ?? text.group}>
    {visible.map((item, index) => <Fragment key={item.id}>
      {renderItem ? renderItem({ item, index, size }) : <QuireAvatar name={item.name} src={item.src}
        fallback={item.fallback} status={item.status} size={size} />}
    </Fragment>)}
    {count > 0 && (renderOverflow ? renderOverflow({ count })
      : <span className={"qk-avatar-group__overflow qk-avatar--" + size} aria-label={text.overflow(count)}>+{count}</span>)}
  </div>;
});
