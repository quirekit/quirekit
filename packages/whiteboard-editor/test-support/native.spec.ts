import { expect, test, type Page } from "@playwright/test";
import type { WhiteboardEditor } from "../src/board/types";

/** @param page - Standalone workspace. @returns Passive source. */
async function read(page: Page) {
  return page.evaluate(() => (window as unknown as { whiteboardDemo: WhiteboardEditor }).whiteboardDemo.captureDraft());
}

/** @param page - Live workspace. @param from - Start point. @param to - End point. */
async function stroke(page: Page, from: number[], to: number[]): Promise<void> {
  await page.mouse.move(from[0]!, from[1]!);
  await page.mouse.down();
  await page.mouse.move(to[0]!, to[1]!, { steps: 14 });
  await page.mouse.up();
}

test.describe("retina drawing", () => {
  test.use({ deviceScaleFactor: 2 });
  test("freehand records one operation, projects actual pixels and can be erased", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("radio", { name: "画笔" }).click();
    const canvas = page.locator(".qk-board-canvas"),
      box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + 250, box.y + 200);
    await page.mouse.down();
    await page.mouse.move(box.x + 490, box.y + 200, { steps: 14 });
    expect(await read(page)).toBeNull();
    await page.mouse.up();
    const elements = (await read(page))!.elements;
    expect(elements).toHaveLength(1);
    expect(elements[0]!.type).toBe("freedraw");
    expect((elements[0]!.points as number[][]).length).toBeGreaterThan(6);
    await expect
      .poll(() =>
        canvas.evaluate(el => {
          const c = el as HTMLCanvasElement;
          return [c.width / c.clientWidth, c.getContext("2d")!.getImageData(740, 400, 1, 1).data[3]];
        })
      )
      .toEqual([2, 255]);
    await page.keyboard.press("ControlOrMeta+z");
    expect((await read(page))!.elements).toEqual([]);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    expect((await read(page))!.elements).toEqual(elements);
    await page.getByRole("radio", { name: "橡皮擦" }).click();
    await page.mouse.click(box.x + 370, box.y + 200);
    expect((await read(page))!.elements).toHaveLength(0);
  });
});

test("notes, attached arrows, movement and anchored wheel zoom round trip", async ({ page }) => {
  await page.goto("/");
  const radio = (name: string) => page.getByRole("radio", { name, exact: true });
  await radio("便签").click();
  await page.mouse.click(370, 300);
  await page.keyboard.insertText("集合地点");
  await page.keyboard.press("Escape");
  await radio("椭圆").click();
  await stroke(page, [680, 250], [840, 350]);
  await radio("箭头").click();
  await stroke(page, [370, 300], [760, 300]);
  const before = (await read(page))!.elements;
  expect(before.map(e => e.type)).toEqual(["rectangle", "text", "rectangle", "ellipse", "arrow"]);
  expect(before[4]!.startBinding).toMatchObject({ elementId: before[0]!.id });
  expect(before[4]!.endBinding).toMatchObject({ elementId: before[3]!.id });
  await page.mouse.move(370, 300);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -45);
  await page.keyboard.up("Control");
  await expect(page.getByRole("button", { name: "重置缩放" })).not.toHaveText("100%");
  expect((await read(page))!.elements).toEqual(before);
  await stroke(page, [370, 300], [520, 300]);
  const after = (await read(page))!.elements;
  const dx = Number(after[0]!.x) - Number(before[0]!.x);
  expect(dx).toBeCloseTo(150 / Math.exp(0.405));
  expect(Number(after[1]!.x) - Number(before[1]!.x)).toBeCloseTo(dx);
  expect(Number(after[4]!.x) - Number(before[4]!.x)).toBeCloseTo(dx);
  await page.keyboard.press("ControlOrMeta+z");
  expect((await read(page))!.elements).toEqual(before);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await page.getByRole("button", { name: "保存到本机" }).click();
  await expect(page.getByText("已保存到本机")).toBeVisible();
  await page.reload();
  await expect(radio("便签")).toBeVisible();
  expect((await read(page))!.elements).toEqual(after);
});

test("cancelled input, an IME and a later read-only transition cannot publish an in-flight gesture", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "矩形" }).click();
  await page.mouse.move(300, 340);
  await page.mouse.down();
  await page.mouse.move(650, 460);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect((await read(page))!.elements).toHaveLength(0);
  await page.getByRole("radio", { name: "文字" }).click();
  await page.mouse.click(400, 300);
  const input = page.locator(".qk-board-text");
  await input.dispatchEvent("compositionstart");
  await input.fill("进行中");
  expect(await read(page)).toBeNull();
  expect(
    await page.evaluate(async () => {
      const api = (window as unknown as { whiteboardDemo: WhiteboardEditor }).whiteboardDemo;
      return api.snapshot().then(
        () => "unexpected",
        err => err.code
      );
    })
  ).toBe("composing");
  await input.dispatchEvent("compositionend");
  await input.press("Escape");
  await page.evaluate(() => (window as unknown as { whiteboardDemo: WhiteboardEditor }).whiteboardDemo.setReadOnly(true));
  const frozen = await read(page);
  expect(frozen!.elements[0]!.text).toBe("进行中");
  await stroke(page, [300, 320], [510, 460]);
  await page.keyboard.press("Delete");
  expect(await read(page)).toEqual(frozen);
  await expect(page.locator(".qk-board-tools")).toBeHidden();
});

test("inline image pixels and imported extension fields survive duplicate, delete and save", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("radio", { name: "插入图片" })).toBeVisible();
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 80;
    canvas.height = 48;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#a53875";
    ctx.fillRect(0, 0, 80, 48);
    return canvas.toDataURL();
  });
  await page.locator(".qk-board input[accept*=jpeg]").setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(data.split(",")[1]!, "base64")
  });
  await expect.poll(async () => (await read(page))?.elements.length).toBe(1);
  const image = (await read(page))!.elements[0]!;
  expect(image).toMatchObject({ type: "image", width: 80, height: 48 });
  await page.keyboard.press("ControlOrMeta+d");
  expect((await read(page))!.elements).toHaveLength(2);
  await page.keyboard.press("Delete");
  const scene = (await read(page))!;
  expect(scene.elements).toEqual([image]);
  expect(Object.keys(scene.files)).toEqual([image.fileId]);
  const updated = { ...scene, elements: [{ ...image, customData: { legacyLabel: "保留图像", cropPolicy: "v2" } }] };
  const result = await page.evaluate(async input => {
    const api = (window as unknown as { whiteboardDemo: WhiteboardEditor }).whiteboardDemo;
    await api.importScene(input);
    const { preview, scene } = await api.snapshot();
    const img = new Image();
    img.src = preview.dataUrl;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    return { scene, rgba: Array.from(ctx.getImageData(img.width / 2, img.height / 2, 1, 1).data) };
  }, JSON.stringify(updated));
  expect(result.scene).toEqual(updated);
  expect(result.rgba).toEqual([165, 56, 117, 255]);
});
