import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/** @param page - Browser workspace. @param elements - Exchange objects. @param files - Embedded assets. */
async function load(page: Page, elements: object[], files = {}): Promise<void> {
  await page.locator(".qk-board-canvas").waitFor();
  const scene = {
    type: "excalidraw",
    version: 2,
    source: "exchange",
    files,
    appState: {},
    elements: elements.map((item, i) => ({
      id: "object" + i,
      x: 50,
      y: 50,
      width: 100,
      height: 80,
      angle: 0,
      strokeWidth: 2,
      opacity: 100,
      strokeColor: "#141414",
      roughness: 0,
      groupIds: [],
      version: 1,
      versionNonce: i + 1,
      isDeleted: false,
      ...item
    }))
  };
  await page.locator('input[type=file][accept*="excalidraw"]').setInputFiles({
    name: "exchange.excalidraw",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(scene))
  });
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements[0]?.id)).toBe("object0");
}

test("cropped source pixels do not enter the static preview", async ({ page }) => {
  await page.goto("/");
  const dataURL = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 100;
    c.height = 50;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "red";
    ctx.fillRect(0, 0, 50, 50);
    ctx.fillStyle = "lime";
    ctx.fillRect(50, 0, 50, 50);
    return c.toDataURL();
  });
  await load(
    page,
    [
      {
        type: "image",
        fileId: "sample",
        status: "saved",
        scale: [-1, 1],
        crop: { x: 100, y: 0, width: 100, height: 100, naturalWidth: 200, naturalHeight: 100 }
      }
    ],
    { sample: { id: "sample", dataURL, mimeType: "image/png", created: 1 } }
  );
  const pixels = await page.evaluate(async () => {
    const img = new Image();
    img.src = (await window.whiteboardDemo!.snapshot()).preview.dataUrl;
    await img.decode();
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return [90, 210].map((x) => Array.from(ctx.getImageData(x, 75, 1, 1).data));
  });
  expect(pixels).toEqual([
    [0, 255, 0, 255],
    [0, 255, 0, 255]
  ]);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "命令菜单", exact: true }).click();
  await page.getByRole("combobox", { name: "命令菜单" }).fill("导出整页 SVG");
  await page.getByRole("option", { name: "导出整页 SVG", exact: true }).click();
  const svg = await readFile(await (await download).path(), "utf8");
  expect(svg).not.toContain(dataURL);
  const region = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = new DOMParser().parseFromString(source, "image/svg+xml").querySelector("image")!.getAttribute("href")!;
    await image.decode();
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return [image.width, image.height, ...ctx.getImageData(0, 0, 1, 1).data];
  }, svg);
  expect(region).toEqual([50, 50, 0, 255, 0, 255]);
  const canvas = page.locator(".qk-board-canvas");
  await canvas.dblclick();
  await page.getByRole("button", { name: "重置", exact: true }).click({ timeout: 3000 });
  await page.getByRole("button", { name: "应用裁剪", exact: true }).click();
  const crop = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements[0]?.crop);
  expect(await crop()).toBeNull();
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  expect(await crop()).toMatchObject({ x: 100, width: 100 });
  await paste(page, "text/plain", svg);
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.at(-1)?.fileId)).not.toBe("sample");
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.at(-1)?.type)).toBe("image");
});

test("six imported markers paint six distinct silhouettes", async ({ page }) => {
  await page.goto("/");
  await load(
    page,
    ["bar", "triangle", "diamond_outline", "arrow", "circle", "crowfoot_many"].map((endArrowhead, i) => ({
      y: 50 + 50 * i,
      type: "arrow",
      height: 0,
      width: 202,
      points: [
        [0, 0],
        [202, 0]
      ],
      endArrowhead
    }))
  );
  const unique = await page.evaluate(async () => {
    const img = new Image();
    img.src = (await window.whiteboardDemo!.snapshot()).preview.dataUrl;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext("2d")!;
    const rows = new Set<string>();
    for (let i = 0; i < 6; i++) {
      ctx.drawImage(
        img,
        img.width * (1 - 54 / 250),
        (img.height * (i * 50 + 4)) / 298,
        (img.width * 45) / 250,
        (img.height * 40) / 298,
        0,
        0,
        48,
        48
      );
      const px = ctx.getImageData(0, 0, 48, 48).data;
      rows.add(String(Math.round(px.filter((n, j) => j % 4 === 0 && n < 120).length / 9)));
    }
    return rows.size;
  });
  expect(unique).toBeGreaterThanOrEqual(5);
});

/** @param page - Focused editor. @param type - Native clipboard MIME. @param data - Serialized clipboard entry. */
async function paste(page: Page, type: string, data: string): Promise<void> {
  await page.locator(".qk-board").evaluate(
    (root, [mime, source]) => {
      const transfer = new DataTransfer();
      transfer.setData(mime!, source!);
      root.dispatchEvent(new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true }));
    },
    [type, data]
  );
}

test("exchange clipboard keeps editable shapes and rejects external SVG references", async ({ page }) => {
  await page.goto("/");
  const shape = { id: "old", type: "diamond", x: 0, y: 0, width: 100, height: 100, angle: 0, version: 1, versionNonce: 1 };
  await load(page, [{ type: "rectangle" }]);
  await paste(page, "application/vnd.excalidraw+json", JSON.stringify({ type: "excalidraw/clipboard", elements: [shape] }));
  const elements = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  expect((await elements()).at(-1)).toMatchObject({ type: "diamond", width: 100 });
  expect((await elements()).at(-1)?.id).not.toBe("old");
  await paste(page, "text/plain", '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.invalid/a"/></svg>');
  await expect(page.getByText(/SVG/).first()).toBeVisible({ timeout: 2200 });
  expect(await elements()).toHaveLength(2);
});

test("the minimap follows a connector path without painting its empty interior", async ({ page }) => {
  await page.goto("/");
  await load(page, [
    {
      type: "line",
      width: 200,
      height: 100,
      points: [
        [0, 0],
        [200, 0],
        [200, 100]
      ]
    }
  ]);
  await page.getByRole("button", { name: "命令菜单", exact: true }).click();
  await page.getByRole("option", { name: "显示小地图", exact: true }).click();
  const values = await page.getByLabel("小地图").evaluate((el) => {
    const surface = el as HTMLCanvasElement;
    const ctx = surface.getContext("2d")!;
    const alpha = (x: number, y: number) => ctx.getImageData(x, y, 1, 1).data[3]!;
    return [alpha(168, 24), alpha(168, 100)];
  });
  expect(values[0]!).toBeGreaterThan(140);
  expect(values[1]!).toBeLessThan(60);
});

test("an upstream sticky and embedded SVG stay visible and editable on reopening", async ({ page }) => {
  await page.goto("/");
  const mark = '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><circle cx="30" cy="30" r="29" fill="#ff3000"/></svg>';
  const dataURL = "data:image/svg+xml;base64," + Buffer.from(mark).toString("base64");
  await load(page, [
    { type: "rectangle" },
    { type: "stickynote", baseHeight: 80, x: 200, backgroundColor: "#ffee77", boundElements: [{ type: "text", id: "object2" }] },
    { type: "text", text: "想法", originalText: "想法", containerId: "object1", x: 210, fontSize: 16 },
    { type: "image", fileId: "logo", x: 360 }
  ], { logo: { id: "logo", mimeType: "image/svg+xml", dataURL } });
  const source = await page.evaluate(async () => (await window.whiteboardDemo!.snapshot()).scene);
  expect(source.elements[1]).toMatchObject({ customData: { quirekitKind: "note" }, baseHeight: 80 });
  expect(source.files.logo).toMatchObject({ mimeType: "image/png", dataURL: expect.stringMatching(/^data:image\/png;base64,/) });
  const download = page.waitForEvent("download");
  await page.getByRole("button",{name:"下载源文件"}).click();
  const raw = JSON.parse(await readFile(await (await download).path(), "utf-8"));
  expect(raw.elements[1]).toMatchObject({ type:"stickynote", baseHeight:80 });
  await page.evaluate(scene => window.whiteboardDemo!.importScene(scene), JSON.stringify(raw));
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements[2]?.containerId)).toBe("object1");
});

for (const format of ["PNG", "SVG"]) {
  test("editable " + format + " round-trips only selected objects and supports further edits", async ({ page }) => {
    await page.goto("/");
    await load(page, [{ type: "rectangle", backgroundColor: "#ee6677" }, { type: "ellipse", x: 270 }]);
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>(".qk-board-canvas")!;
      canvas.focus();
    });
    await page.locator(".qk-board-canvas").click({ position: await page.locator(".qk-board-canvas").evaluate(canvas => {
      const matrix = (canvas as HTMLCanvasElement).getContext("2d")!.getTransform();
      return { x: (100 * matrix.a + matrix.e) / devicePixelRatio, y: (90 * matrix.d + matrix.f) / devicePixelRatio };
    }) });
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "命令菜单", exact: true }).click();
    const label = "导出选区为可编辑 " + format;
    await page.getByRole("combobox", { name: "命令菜单" }).fill(label);
    await page.getByRole("option", { name: label, exact: true }).click({ timeout: 3500 });
    const file = await download;
    const buffer = await readFile(await file.path());
    await page.reload();
    await page.locator(".qk-board-canvas").waitFor();
    await page.locator('input[type=file][accept*="excalidraw"]').setInputFiles({
      name: file.suggestedFilename(), mimeType: format === "PNG" ? "image/png" : "image/svg+xml", buffer
    });
    const scene = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements);
    await expect.poll(scene).toMatchObject([{ type: "rectangle", backgroundColor: "#ee6677" }]);
    await page.locator(".qk-board-canvas").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    await expect.poll(scene).toHaveLength(0);
  });
}

test("paste table as radar, another series or plain text", async ({page})=>{
  await page.goto("/");
  const rows = "季度\t去年\t今年\n春\t1\t-1\n夏\t2\t3\n秋\t3\t5";
  for (const label of ["雷达图","柱状图","折线图","粘贴为文本"]) {
    await paste(page,"text/plain",rows);
    await page.getByText(label,{exact:true}).click();
    const items = await page.evaluate(()=>window.whiteboardDemo!.captureDraft()!.elements);
    if (label==="粘贴为文本") expect(items[0]?.originalText).toBe(rows);
    else {
      expect(items.filter(i=>i.type==="text").map(i=>i.originalText)).toEqual(expect.arrayContaining(["去年","今年","秋"]));
      expect(items.filter(i=>i.type===(label==="柱状图"?"rectangle":"ellipse"))).toHaveLength(6);
      expect(items.filter(i=>i.type==="line" && i.strokeWidth===3)).toHaveLength(label==="柱状图"?0:2);
    }
    await page.getByRole("button",{name:"撤销",exact:true}).click();
  }
});

test("exchange fonts are local and loaded before a cold snapshot",async ({page})=>{
  await page.goto("/");
  const families = [1,3,5,6,7,8,10,"local:Nunito","provider:My Font"];
  await load(page,families.map((fontFamily,i)=>({type:"text",text:"Idea",originalText:"Idea",fontSize:24,fontFamily,y:60*i})));
  const result=await page.evaluate(async()=>{
    const api=window.whiteboardDemo!;
    const snapshot=await api.snapshot();
    const fonts:string[]=[];
    document.fonts.forEach(face=>{if(face.status==="loaded")fonts.push(face.family.replaceAll('"',""));});
    return {fonts,families:snapshot.scene.elements.map(el=>el.fontFamily),same:snapshot.preview.dataUrl===(await api.snapshot()).preview.dataUrl};
  });
  expect(result.fonts).toEqual(expect.arrayContaining(["Virgil","Cascadia","Excalifont","Nunito","Lilita One","Comic Shanns","Assistant"].map(family=>"QuireBoard "+family)));
  expect(result.families).toEqual(families);
  expect(result.same).toBeTruthy();
});
