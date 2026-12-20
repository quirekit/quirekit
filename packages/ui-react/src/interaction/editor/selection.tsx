import {
  createQuireSelectionGesture, createQuireSelectionHandles,
  type QuireSelectionGestureController, type QuireSelectionHandlesController
} from "@quirekit/ui/shared";
import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { QuireSelectionGestureProps, QuireSelectionHandlesProps } from "./types";

/** @param props - Host selection surface and gesture events. @returns A native surface bound for one mounted lifetime. */
export const QuireSelectionGesture = /* @__PURE__ */ withRef(function QuireSelectionGesture(props: QuireSelectionGestureProps) {
  const {
    ref, className, disabled, longPressDelay, movementThreshold, pointerTypes, ignore, onLongPressStart, onLongPress,
    onSelectionStart, onSelectionChange, onSelectionComplete, onCancel, ...surface
  } = props;
  const target = useRef<HTMLDivElement>(null);
  const controller = useRef<QuireSelectionGestureController | null>(null);
  const current = useRef(props);
  useLayoutEffect(() => { current.current = props; });
  useImperativeHandle(ref, () => ({ cancel: () => controller.current?.cancel() }), []);

  // Preserve the original pointer session across host redraws while delivering events to the latest callbacks.
  useLayoutEffect(() => {
    if (!target.current) return;
    const { disabled, longPressDelay, movementThreshold, pointerTypes } = current.current;
    const binding = createQuireSelectionGesture({
      target: target.current, disabled, longPressDelay, movementThreshold, pointerTypes,
      ignore: event => current.current.ignore?.(event) ?? false,
      onLongPressStart: detail => current.current.onLongPressStart?.(detail),
      onLongPress: detail => current.current.onLongPress?.(detail),
      onSelectionStart: detail => current.current.onSelectionStart?.(detail),
      onSelectionChange: detail => current.current.onSelectionChange?.(detail),
      onSelectionComplete: detail => current.current.onSelectionComplete?.(detail),
      onCancel: detail => current.current.onCancel?.(detail)
    });
    controller.current = binding;
    return () => { controller.current = null; binding.destroy(); };
  }, []);
  useLayoutEffect(() => {
    controller.current?.update({ disabled, longPressDelay, movementThreshold, pointerTypes });
  }, [disabled, longPressDelay, movementThreshold, pointerTypes]);
  return <div {...surface} ref={target} className={cx("qk-selection-gesture", className)} />;
});

/** @param props - Current selection geometry and drag callbacks. @returns A projection of stable selection handles. */
export const QuireSelectionHandles = /* @__PURE__ */ withRef(function QuireSelectionHandles(props: QuireSelectionHandlesProps) {
  const {
    ref, className, selection, disabled = false, selecting = false, longPressDelay, movementThreshold,
    onDragStart, onDrag, onLongPressStart, onLongPress, onDragEnd, onSelectionComplete, onNudge, ...surface
  } = props;
  const messages = useQuireKitMessages("selectionHandles");
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<QuireSelectionHandlesController | null>(null);
  const current = useRef(props);
  useLayoutEffect(() => { current.current = props; });
  useImperativeHandle(ref, () => ({ cancel: () => controller.current?.cancel() }), []);

  // Selection can change from caret to range during capture. Only update the shared projection in that case.
  useLayoutEffect(() => {
    if (!host.current) return;
    const binding = createQuireSelectionHandles({
      ownerDocument: host.current.ownerDocument, selection: null,
      onDragStart: detail => current.current.onDragStart?.(detail),
      onDrag: detail => current.current.onDrag?.(detail),
      onLongPressStart: detail => current.current.onLongPressStart?.(detail),
      onLongPress: detail => current.current.onLongPress?.(detail),
      onDragEnd: detail => current.current.onDragEnd?.(detail),
      onSelectionComplete: detail => current.current.onSelectionComplete?.(detail),
      onNudge: detail => current.current.onNudge?.(detail)
    });
    controller.current = binding;
    host.current.append(binding.element);
    return () => { controller.current = null; binding.destroy(); };
  }, []);
  useLayoutEffect(() => {
    controller.current?.update({ selection, disabled, selecting, longPressDelay, movementThreshold, messages });
  }, [selection, disabled, selecting, longPressDelay, movementThreshold, messages]);
  return <div {...surface} ref={host} className={cx("qk-selection-handles__host", className)} />;
});
