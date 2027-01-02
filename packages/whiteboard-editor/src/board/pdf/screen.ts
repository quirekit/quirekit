import { whiteboardPdfSize, type WhiteboardPdf } from "@quirekit/whiteboard";
import type { Board } from "../session";

/** @param board - One mounted workspace. @returns A paper layer behind all writable marks. */
export function paperLayer(board: Board) {
  let sheet: { pdf: WhiteboardPdf; index: number; canvas?: HTMLCanvasElement; failed?: boolean } | undefined;
  /** @param ctx - Canvas in world units. */
  return function paintPaper(ctx: CanvasRenderingContext2D) {
    const { pdf, active: index } = board.book.state;
    if (!pdf) {
      sheet = undefined;
      delete board.canvas.dataset.pdf;
      return;
    }
    const { width, height } = whiteboardPdfSize(pdf.pages[index]!);
    if (sheet?.pdf !== pdf || sheet.index !== index) {
      sheet = { pdf, index };
      const requested = sheet;
      board.canvas.dataset.pdf = "loading";
      void import("./raster")
        .then(({ paper }) => paper(board.owner, pdf, index))
        .then((canvas) => {
          if (requested !== sheet || board.lifetime.signal.aborted) return;
          requested.canvas = canvas;
          board.canvas.dataset.pdf = String(index + 1);
          board.draw();
        })
        .catch(() => {
          if (requested !== sheet || board.lifetime.signal.aborted) return;
          requested.failed = true;
          board.canvas.dataset.pdf = "error";
          board.draw();
        });
    }
    ctx.save();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#b9c4d6";
    ctx.lineWidth = 1 / board.camera.k;
    ctx.strokeRect(0, 0, width, height);
    if (sheet.canvas) ctx.drawImage(sheet.canvas, 0, 0, width, height);
    else {
      ctx.fillStyle = "#475569";
      ctx.textAlign = "center";
      ctx.font = "14px sans-serif";
      ctx.fillText(
        sheet.failed
          ? board.t("PDF 读取失败，请重新打开", "Reopen the PDF to retry")
          : board.t("正在加载 PDF…", "Loading PDF…"),
        width / 2,
        height / 2,
        width * 0.9
      );
    }
    ctx.restore();
  };
}
