import { defineComponent, h, type VNodeChild } from "vue";
import { commentBodyParts } from "./inline";
import type { MdCommentPart } from "../types";

/** @param part - Parsed inline mark. @returns Safe text or the corresponding Vue element. */
function render(part: MdCommentPart): VNodeChild {
  if (typeof part === "string") return part;
  return h(part.tag, part.href === undefined ? {} : {
    href: part.href, target: "_blank", rel: "noopener noreferrer", class: part.className
  }, part.children.map(render));
}

/** @param body - Markdown supplied by a comment author. @returns Allowed inline marks and literal text. */
export function renderCommentBody(body: string): VNodeChild[] {
  return commentBodyParts(body).map(render);
}

/** Comment body renderer for the card's `body` slot. */
export const CommentBody = defineComponent({
  name: "MdCommentBody",
  props: { /** Comment body Markdown. */ body: { type: String, required: true } },
  /** @param props - Body to render. @returns Render function. */
  setup(props) { return () => h("span", renderCommentBody(props.body)); },
});
