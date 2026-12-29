import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import { exportWhiteboard } from "./helpers";

test("three marked panels produce one overview and three exact crops after reopening", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const canvas = page.locator("canvas.qk-board-canvas");
  const bounds = (await canvas.boundingBox())!;
  for (const i of [2, 0, 1]) {
    await page.getByRole("radio", { name: "矩形", exact: true }).click();
    const x = bounds.x + 260 + 260 * i, y = bounds.y + 220;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 150 + 15 * i, y + 200, { steps: 6 });
    await page.mouse.up();
    await button("设为导出分区").click();
    await expect(button("取消导出分区")).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByTestId("button-undo").click();
  await expect(button("设为导出分区")).toBeVisible();
  await button("设为导出分区").click();
  const source = await exportWhiteboard(page);
  expect(source.elements.filter(e => (e as { customData?: { quirekitExportRegion?: boolean } }).customData?.quirekitExportRegion)).toHaveLength(3);
  await button("保存到本机").click();
  await page.reload();
  await canvas.waitFor();
  const download = page.waitForEvent("download");
  await button("导出 4 张图片（ZIP）").click();
  const zip = await download;
  expect(zip.suggestedFilename()).toMatch(/\.zip$/u);
  const files = unzipSync(await readFile(await zip.path()));
  expect(Object.keys(files)).toEqual(["00-overview.png", "01.png", "02.png", "03.png"]);
  const sizes = Object.values(files).map(bytes => [Buffer.from(bytes).readUInt32BE(16), Buffer.from(bytes).readUInt32BE(20)]);
  expect(sizes[0]![0]).toBeGreaterThan(1000);
  expect(sizes.slice(1)).toEqual([[300, 400], [330, 400], [360, 400]]);
});

test("cuts at the card edge, hides frame guides and keeps the whole-page PNG default", async ({page}) => {
  await page.goto("/");
  const imageButton = page.getByRole("button", { name: "导出 PNG 图片", exact: true });
  await page.locator(".qk-board-canvas").waitFor();
  const single = page.waitForEvent("download");
  await imageButton.click();
  expect((await single).suggestedFilename()).toMatch(/\.png$/u);
  const source = await exportWhiteboard(page);
  const rect = (id:string, x:number, color:string) => ({
    id,type:"rectangle",x,y:30,width:150,height:200,backgroundColor:color,strokeColor:"transparent",
    customData:{quirekitExportRegion:true}
  });
  const items = [
    rect("middle",180,"#00ff00"), rect("right",360,"#0000ff"), rect("left",0,"#ff0000"),
    {...rect("stripe",140,"#000000"),width:50,height:40,y:120,customData:{}},
    {...rect("guide",360,"transparent"),type:"frame",strokeColor:"#00ff00",strokeWidth:6,customData:{quirekitExportRegion:true}}
  ];
  await page.evaluate(async data => window.whiteboardDemo!.importScene(data),JSON.stringify({...source,elements:items}));
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button",{name:"导出 5 张图片（ZIP）"}).click();
  const archive = unzipSync(await readFile(await (await downloaded).path()));
  const pixels = await page.evaluate(async files => Promise.all(files.map(async data => {
    const img = new Image();
    img.src="data:image/png;base64,"+data;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width=img.width;
    canvas.height=img.height;
    const ctx=canvas.getContext("2d")!;
    ctx.drawImage(img,0,0);
    return [1,150,298].map(x=>Array.from(ctx.getImageData(x,200,1,1).data.slice(0,3)));
  })), Object.values(archive).slice(1).map(file=>Buffer.from(file).toString("base64")));
  const red=[255,0,0], green=[0,255,0], blue=[0,0,255], black=[0,0,0];
  expect(pixels).toEqual([[red,red,black],[black,green,green],[blue,blue,blue],[blue,blue,blue]]);
});
