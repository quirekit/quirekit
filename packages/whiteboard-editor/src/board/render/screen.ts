import { paperLayer } from "../pdf/screen";
import { erasePreview } from "../input/erase";
import { pendingPath } from "./pending";
import { gridStep } from "../input/pointer/snap";
import { drawLoop, guides } from "./guides";
import { orderedRegions } from "../model/regions";
import { connector } from "../model/connector";
import { connectorHandles } from "./connector";
import { expand } from "../model/scene";
import { area, scenePoint, union } from "../model/geometry";
import type { Box } from "../model/types";
import { positionText } from "../input/text";
import type { Board } from "../session";
import { positionActions } from "../ui/placement";
import { noteWindow } from "../web/note";
import { websiteLayer } from "../web/layer";
import { paint } from "./paint";

/** @param ctx - Scene context. @param box - Shared selected extent. @param k - Zoom. @param handles - Show manipulation anchors. */
function outline(ctx: CanvasRenderingContext2D, box: Box, k: number, handles: boolean): void {
  ctx.save();
  ctx.lineWidth = 1.5 / k;
  ctx.strokeStyle = "#3975ef";
  ctx.fillStyle = "#4279ee12";
  ctx.fillRect(box.x, box.y, box.width, box.height);
  ctx.strokeRect(box.x, box.y, box.width, box.height);
  if (handles) {
    const r = 5 / k,
      x = box.x + box.width / 2;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(x, box.y);
    ctx.lineTo(x, box.y - 21 / k);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, box.y - 26 / k, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** @param board - Workspace. @returns Full repaint projection shared by both hosts. */
export function screen(board: Board) {
  const paper=paperLayer(board);
  const { canvas } = board,
    note = noteWindow(board), websites = websiteLayer(board);
  let lastCamera:typeof board.camera|undefined;
  let previous: typeof board.scene.elements | undefined;
  let regions: ReturnType<typeof orderedRegions> = [];
  return () => {
    const { x, y, k } = board.camera,
      width = board.root.clientWidth,
      height = board.root.clientHeight;
    const ratio = Math.min(3, board.win.devicePixelRatio || 1),
      scene = board.preview ?? board.scene;
    const w = Math.round(width * ratio),
      h = Math.round(height * ratio);
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d")!;
    ctx.resetTransform();
    ctx.clearRect(0, 0, w, h);
    const step = gridStep(k)*k;
    canvas.style.backgroundSize = step + "px " + step + "px";
    canvas.style.backgroundPosition = x + "px " + y + "px";
    canvas.style.backgroundColor = board.dark ? "#1d2330" : String(scene.appState.viewBackgroundColor ?? "#ffffff");
    ctx.setTransform(k * ratio, 0, 0, k * ratio, x * ratio, y * ratio);
    const viewport = { ...scenePoint(board.camera, { x: -32, y: -32 }), width: (width + 64) / k, height: (height + 64) / k };
    paper(ctx);
    paint(
      ctx,
      scene.elements,
      {
        inks: board.registry.addInkRenderers,
        window:note(scene, width, height),
        fileViews: board.sources.views,
        english: board.english,
        images: board.images,
        erasing: board.erasing,
        inkClip: erasePreview(board, viewport),
        dark: board.dark
      },
      viewport
    );
    board.relations.paint(ctx, scene, viewport);
    // Export order belongs to the editor overlay only. Raster output stays free of badges.
    if (previous !== scene.elements) {
      previous = scene.elements;
      regions = orderedRegions(previous);
    }
    regions.forEach((region, index) => {
      const label = board.t("导出 ", "Export ") + String(index + 1).padStart(2, "0");
      ctx.save();
      ctx.translate(region.x + region.width, region.y);
      ctx.scale(1 / k, 1 / k);
      ctx.font = "500 11px system-ui";
      const width = ctx.measureText(label).width + 14;
      ctx.fillStyle = board.dark ? "#343d55" : "#edf2ff";
      ctx.beginPath();
      ctx.roundRect(-width, -24, width, 19, 5);
      ctx.fill();
      ctx.fillStyle = board.dark ? "#dde4ff" : "#4156bb";
      ctx.fillText(label, -width + 7, -11);
      ctx.restore();
    });
    const { handles } = board;
    let show = false;
    // Expose the parent grips while its label still has focus. Pointer down
    // commits that same draft before starting the resize.
    const parent = board.editing?.dataset.parent;
    // This transient citation takes the place of the selection outline. Leave
    // the actual selection, hit targets and exported drawing untouched.
    if (board.comparison?.scene === scene && !parent && !board.editing && !board.lasso) {
      const {box}=board.comparison, pad=5/k;
      outline(ctx,{x:box.x-pad,y:box.y-pad,width:box.width+2*pad,height:box.height+2*pad},k,false);
    } else if (parent || (board.selected.size && !board.editing && !board.lasso)) {
      const ids = parent ? expand(scene.elements, new Set([parent])) : (board.preview && board.previewCopies) || board.selected;
      const items = ids===board.selected && scene===board.scene ? board.selection : scene.elements.filter(e => ids.has(e.id));
      if (items.length) {
        let box = area(items);
        if (board.root.dataset.comparing !== undefined && !parent) {
          const pad = 5 / k;
          outline(ctx, { x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 }, k, false);
        } else if (board.loop && !parent) {
          // Anchor to the actual preview, including snap corrections, without changing the retained loop.
          ctx.save();
          ctx.translate(box.x, box.y);
          drawLoop(ctx, board.loop.points, k);
          ctx.restore();
          const bounds = board.loop.bounds;
          box = union([box, { ...bounds, x: box.x + bounds.x, y: box.y + bounds.y }]);
        } else {
          show = board.tool !== "multi" && !board.readOnly && !items.some(e => e.locked);
          const line = show && connector(items);
          if (line) {
            connectorHandles(ctx, line, k);
            show = false;
          } else outline(ctx, box, k, show);
        }
        positionActions(board, { x: x + box.x * k, y: y + box.y * k, width: box.width * k, height: box.height * k }, width, height);
        if (show) {
          Object.assign(handles.style, {
            left: x + box.x * k + "px",
            top: y + box.y * k + "px",
            width: box.width * k + "px",
            height: box.height * k + "px"
          });
          handles.toggleAttribute("data-short", box.height * k < 54);
          handles.toggleAttribute("data-narrow", box.width * k < 54);
        }
      }
    }
    handles.hidden = !show;
    if (board.marquee) outline(ctx, board.marquee, k, false);
    pendingPath(ctx,board);
    guides(ctx,board);
    if (board.registry.listens("viewportUpdate") && (!lastCamera || lastCamera.x!==x || lastCamera.y!==y || lastCamera.k!==k)) {
      lastCamera={x,y,k};
      board.registry.emit("viewportUpdate",{x,y,k});
    }
    for (const paint of board.registry.addOverlays.values()) {
      ctx.save();
      try{paint(ctx,{x,y,k});}catch(error){console.error(error);}finally{ctx.restore();}
    }
    board.room?.paint(ctx);
    board.map.paint();
    websites(scene);
    positionText(board);
  };
}
