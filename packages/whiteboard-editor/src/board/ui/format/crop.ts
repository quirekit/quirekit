import type { QuireKitImageCrop } from "@quirekit/ui/shared";
import { imageSource } from "../../model/crop";
import { updateScene } from "../../model/scene";
import type { Item } from "../../model/types";
import type { Board } from "../../session";
import type { WhiteboardControl } from "../../types";
import { button, node, panel } from "../dom";

/** @param board - Crop owner. @param item - One source image. */
export function cropImage(board: Board, item: Item): void {
  const img = board.images.get(String(item.fileId));
  if (!img?.naturalWidth || board.readOnly || item.locked) return;
  const base = board.scene;
  const { naturalWidth: w, naturalHeight: h } = img;
  const source = imageSource(item, w, h) ?? { x: 0, y: 0, width: w, height: h };
  let value: QuireKitImageCrop = {
    left: source.x / w,
    top: source.y / h,
    right: Math.max(0, 1 - (source.x + source.width) / w),
    bottom: Math.max(0, 1 - (source.y + source.height) / h)
  };
  const label = board.t("裁剪图片", "Crop image");
  const pane = panel(board, "crop", label);
  const target = node(board, "div"),
    footer = node(board, "div", "qk-board-crop-actions");
  const apply = board.t("应用裁剪", "Apply crop");
  /** Preserve aspect and the center of the retained pixels, also for mirrored images. */
  function confirm(): void {
    if (board.readOnly || board.scene !== base || !pane.isConnected) return;
    const x = Math.round(w * value.left),
      y = Math.round(h * value.top);
    const width = Math.round(w * (1 - value.right)) - x,
      height = Math.round(h * (1 - value.bottom)) - y;
    if (width <= 0 || height <= 0) return;
    const scale = Array.isArray(item.scale) ? item.scale : [1, 1];
    const dx = (((x + width / 2 - source.x - source.width / 2) * item.width) / source.width) * Number(scale[0]);
    const dy = (((y + height / 2 - source.y - source.height / 2) * item.height) / source.height) * Number(scale[1]);
    const angle = Number(item.angle ?? 0),
      c = Math.cos(angle),
      s = Math.sin(angle);
    const nextWidth = (item.width * width) / source.width,
      nextHeight = (item.height * height) / source.height;
    const crop = width === w && height === h ? null : { x, y, width, height, naturalWidth: w, naturalHeight: h };
    board.closePanel();
    board.commit(
      updateScene(base, [
        {
          ...item,
          crop,
          width: nextWidth,
          height: nextHeight,
          x: item.x + (item.width - nextWidth) / 2 + dx * c - dy * s,
          y: item.y + (item.height - nextHeight) / 2 + dx * s + dy * c
        }
      ])
    );
    board.root.focus({ preventScroll: true });
  }
  pane.append(target, footer);
  if (board.options.onControls) {
    const applyTarget = node(board, "span", "qk-board-slot");
    footer.append(applyTarget);
    const controls: WhiteboardControl[] = [
      {
        kind: "crop",
        label,
        target,
        src: img.src,
        value,
        change: (crop) => {
          value = crop ?? { left: 0, top: 0, right: 0, bottom: 0 };
        }
      },
      { kind: "action", label: apply, target: applyTarget, primary: true, execute: confirm, icon: "check" }
    ];
    board.options.onControls("crop", controls);
    pane.addEventListener("close", () => board.options.onControls?.("crop", []), { once: true });
  } else {
    const preview = img.cloneNode() as HTMLImageElement;
    preview.style.maxWidth = "100%";
    target.append(preview);
    for (const [key, caption] of [
      ["left", board.t("左", "Left")],
      ["right", board.t("右", "Right")],
      ["top", board.t("上", "Top")],
      ["bottom", board.t("下", "Bottom")]
    ] as const) {
      const control = node(board, "input"),
        row = node(board, "label", "", caption);
      control.type = "range";
      control.min = "0";
      control.max = "99";
      control.value = String(value[key] * 100);
      control.oninput = () => {
        value = { ...value, [key]: Number(control.value) / 100 };
        preview.style.clipPath =
          "inset(" + [value.top, value.right, value.bottom, value.left].map((n) => n * 100 + "%").join(" ") + ")";
      };
      row.append(control);
      target.append(row);
    }
    footer.append(button(board, apply, "check", confirm, true));
  }
}
