import { expect, test, type Page } from "@playwright/test";

/** @param page - Empty editor fixture. @returns The live native text host for a centered label. */
async function caption(page: Page) {
  await page.goto("/");
  await page.getByRole("radio", { name: "文字", exact: true }).click();
  await page.mouse.click(510, 330);
  const input = page.getByLabel("编辑文字", { exact: true });
  await input.fill("周末去野餐");
  await input.press("Escape");
  await page.mouse.click(820, 520);
  return input;
}

test("double click keeps canvas ink and inserts at the clicked character without selecting the label", async ({ page }) => {
  const input = await caption(page);
  const canvas = page.locator(".qk-board-canvas");
  /** Wait for selection paint before counting glyph pixels. @returns A stable raster independent of the caret blink. */
  const ink = () => canvas.evaluate(async el => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return (el as HTMLCanvasElement).toDataURL();
  });
  const before = await ink();
  const scene = await page.evaluate(() => window.whiteboardDemo!.captureDraft());
  await page.mouse.dblclick(550, 341);
  await expect(input).toBeFocused();
  expect(await input.evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el.selectionEnd])).toEqual([2, 2]);
  expect(await ink() === before).toBe(true);
  await input.press("Escape");
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft())).toEqual(scene);
  await page.mouse.dblclick(550, 341);
  await page.keyboard.insertText("一起");
  await input.press("Escape");
  const value = () => page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements[0]?.text);
  expect(await value()).toBe("周末一起去野餐");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  expect(await value()).toBe("周末去野餐");
});

test("a candidate session retains input focus even on a key with no composing flag", async ({ page }) => {
  const input = await caption(page);
  await page.mouse.dblclick(550, 341);
  await input.dispatchEvent("compositionstart", { data: "" });
  await input.dispatchEvent("compositionupdate", { data: "一" });
  await input.press("Escape");
  await expect(input).toBeFocused({ timeout: 1000 });
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft())).toBeNull();
  await input.dispatchEvent("compositionend", { data: "" });
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  expect(await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements[0]?.text)).toBe("周末去野餐");
});

test("the real tooltip appears and the floating controls leave with the selection", async ({page}) => {
  await page.goto("/");
  await page.getByRole("radio",{name:"选择",exact:true}).hover();
  await expect(page.getByRole("tooltip")).toContainText("选择");
  await page.getByRole("button",{name:"素材库",exact:true}).click();
  await page.getByRole("button",{name:"插入便签",exact:true}).click();
  const toolbar = page.getByRole("toolbar",{name:"对象工具栏"});
  await toolbar.getByRole("button",{name:"创建素材",exact:true}).hover();
  await expect(page.getByRole("tooltip")).toContainText("创建素材");
  const before = (await toolbar.boundingBox())!;
  await page.mouse.wheel(110,0);
  await expect.poll(async () => Math.round((await toolbar.boundingBox())!.x - before.x)).toBe(-110);
  await page.mouse.wheel(1800,0);
  await expect(toolbar).toBeHidden();
  await page.mouse.wheel(-1910,0);
  await expect(toolbar).toBeVisible();
});

test("new and expanded pages keep the board's shortcuts", async ({page}) => {
  await page.goto("/");
  for(const name of ["新增页面","展开页面","收起页面"]) {
    await page.getByRole("button",{name,exact:true}).click();
    await expect(page.locator(".qk-board")).toBeFocused();
    await page.keyboard.press("n");
    await expect(page.getByRole("radio",{name:"便签",exact:true})).toBeChecked();
    await page.keyboard.press("Escape");
  }
});

test("typing a long note keeps the last line clear of the compact toolbar", async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await page.goto("/");
  await page.locator(".qk-board").focus();
  await page.keyboard.press("n");
  const canvas = (await page.locator(".qk-board-canvas").boundingBox())!;
  await page.mouse.click(canvas.x+160,canvas.y+canvas.height*0.64);
  const input = page.getByLabel("编辑文字",{exact:true});
  await expect(input).toBeFocused();
  await page.keyboard.insertText("上午集合\n一起野餐\n带上水果\n公园散步\n下午看书\n提前回家\n收拾背包\n记得报平安");
  const text = (await input.boundingBox())!, dock = (await page.locator(".qk-board-dock").boundingBox())!;
  expect(text.y + text.height).toBeLessThan(dock.y);
  await input.press("Escape");
  await expect(input).toHaveCount(0);
});

test("click the size once to replace it and undo right after applying formats", async ({page}) => {
  await page.goto("/");
  await page.getByRole("button",{name:"素材库",exact:true}).click();
  await page.getByRole("button",{name:"插入便签",exact:true}).click();
  const input = page.getByRole("combobox",{ name:"字号",exact:true });
  const initial = await input.inputValue();
  await input.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.type("27");
  await page.keyboard.press("Enter");
  await expect(input).toHaveValue("27");
  await page.keyboard.press("Meta+z");
  await expect(input).toHaveValue(initial);
  await page.getByRole("button",{name:"填充",exact:true}).click();
  await page.getByRole("button",{name:"#46A758",exact:true}).click();
  await expect(page.locator(".qk-board")).toBeFocused();
  await expect(page.getByRole("button",{name:"重做",exact:true})).toBeDisabled();
  await page.keyboard.press("Meta+z");
  await expect(page.getByRole("button",{name:"重做",exact:true})).toBeEnabled();
});

test("jumping to the start and end of a tall note keeps the insertion point and dock visible", async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await page.goto("/");
  const board = page.locator(".qk-board");
  await board.focus();
  await page.keyboard.press("n");
  const canvas = (await page.locator(".qk-board-canvas").boundingBox())!;
  await page.mouse.click(canvas.x + 160,canvas.y + canvas.height / 2);
  const input = page.getByLabel("编辑文字",{exact:true});
  const dock = page.locator(".qk-board-dock");
  await input.fill(Array.from({ length: 18 }, (_, i) => (i+1)+". 任务清单").join("\n"));
  await input.press("Meta+ArrowUp");
  await expect.poll(async () => (await input.boundingBox())!.y).toBeGreaterThan(canvas.y + 60);
  await input.press("Meta+ArrowDown");
  await expect.poll(async () => {
    const box = (await input.boundingBox())!;
    return box.y + box.height - (await dock.boundingBox())!.y;
  }).toBeLessThan(0);
  // The local backup status reduces the workspace after the first edit. Check
  // the dock inset within that workspace, independent of the status height.
  const view = (await board.boundingBox())!, controls = (await dock.boundingBox())!;
  expect(view.y + view.height - controls.y - controls.height).toBeCloseTo(8, 0);
  expect(await board.evaluate(el => el.scrollTop)).toBe(0);
});
