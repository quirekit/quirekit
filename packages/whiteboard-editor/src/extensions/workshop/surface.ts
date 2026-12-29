import { node } from "../../plugin";
import type { Board } from "../../plugin";

/** @param board - Active workspace. @param pane - Live discussion body.
 * @param share - Header command kept separate from scrolling content.
 * Move the same input and thread targets across a change of orientation. */
export function mountWorkshopSurface(board: Board, pane: HTMLElement, share: HTMLElement): void {
  const controls = board.options.onControls;
  if (!controls) return;
  const heading = pane.querySelector<HTMLElement>(".qk-board-heading")!;
  const target = node(board, "span");
  const label = board.t("工作坊", "Workshop");
  let compact = false;
  let frame = 0;
  const close = () => {
    if (board.panel !== pane) return;
    board.closePanel();
    board.root.focus({ preventScroll: true });
  };
  /** Keep the header and native close control in the drawer's non-scrolling slots. */
  function resize(): void {
    const narrow = board.root.clientWidth <= 680;
    if (narrow === compact || board.panel !== pane) return;
    board.win.cancelAnimationFrame(frame);
    compact = narrow;
    if (compact) {
      heading.remove();
      pane.classList.remove("qk-board-panel");
      pane.classList.add("qk-workshop-body");
      pane.replaceWith(target);
      // The launching menu must finish its own focus restoration before the drawer starts trapping focus.
      frame = board.win.requestAnimationFrame(() => {
        if (board.panel !== pane || !compact) return;
        controls!("workshopFrame", [
          {
            kind: "workshopFrame",
            target,
            label,
            close,
            body: (el) => {
              if (el instanceof board.win.HTMLElement && pane.parentNode !== el) el.append(pane);
            },
            header: (el) => {
              if (el instanceof board.win.HTMLElement && !board.readOnly && share.parentNode !== el) el.append(share);
            }
          }
        ]);
      });
    } else {
      pane.classList.remove("qk-workshop-body");
      pane.classList.add("qk-board-panel");
      if (!board.readOnly) heading.querySelector("strong")!.after(share);
      pane.prepend(heading);
      target.replaceWith(pane);
      controls!("workshopFrame", []);
    }
  }
  const observer = new ResizeObserver(resize);
  pane.addEventListener(
    "close",
    () => {
      observer.disconnect();
      board.win.cancelAnimationFrame(frame);
      if (compact) controls("workshopFrame", []);
      target.remove();
    },
    { once: true }
  );
  observer.observe(board.root);
  resize();
}
