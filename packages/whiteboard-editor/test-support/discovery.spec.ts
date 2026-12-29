import { expect, test } from "@playwright/test";

test("hover and keyboard give the full page title and tools keep only their name and key", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const title = "小红书图文贴｜灵感白板第 2 期的完整标题";
  await button("页面选项").click();
  await page.getByRole("menuitem").first().click();
  const field = page.getByRole("textbox", { name: "页面名称" });
  await field.fill(title);
  await field.press("Enter");
  const summary = button("页面总览");
  await expect(summary).toContainText(title);
  await summary.hover();
  // A closing tooltip can remain mounted for its exit animation. Only the open one may describe the active control.
  const tip = page.locator('[role="tooltip"][data-state="open"]');
  await expect(tip).toHaveText(title, { timeout: 1800 });
  await page.mouse.move(150, 180);
  await button("上一页").or(button("页面选项")).last().focus();
  await page.keyboard.press("Tab");
  await summary.focus();
  await expect(tip).toHaveText(title, { timeout: 1800 });
  await summary.click();
  await expect(page.locator(".qk-board-pages-grid")).toContainText(title);
  await page.keyboard.press("Escape");
  await button("展开页面").click();
  const thumbnail = page.locator(".qk-board-reel").getByRole("button", { name: title });
  await thumbnail.focus();
  await expect(tip).toHaveText(title, { timeout: 1800 });
  await page.keyboard.press("Tab");
  await expect(tip.filter({ hasText: title })).toBeHidden();
  await thumbnail.hover();
  await expect(tip).toHaveText(title, { timeout: 1800 });
  await button("收起页面").click();
  for (const [name, key] of [
    ["框选与多选", "M"],
    ["分组框", "F"]
  ]) {
    await page.getByRole("radio", { name: name!, exact: true }).hover();
    await expect.poll(async () => (await tip.textContent({ timeout: 1500 }))?.replace(/\s/g, "")).toBe(name! + key);
  }
});

test("empty shape always starts centered and continuous typing works from a double click", async ({ page }) => {
  await page.goto("/");
  const can = page.locator(".qk-board-canvas");
  const bounds = (await can.boundingBox())!;
  const input = page.locator(".qk-board-text");
  const x = bounds.x + 430,
    y = bounds.y + 330;
  await page.getByRole("radio", { name: "矩形", exact: true }).click();
  await page.mouse.click(x, y);
  for (const [dx, dy] of [
    [-60, -30],
    [60, 30],
    [-60, 30],
    [60, -30]
  ]) {
    await page.mouse.dblclick(x + dx!, y + dy!);
    await expect(input).toBeFocused();
    await input.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))));
    const box = (await input.boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - x)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height / 2 - y)).toBeLessThan(2);
    await input.fill("定位");
    await input.fill("");
    expect(Math.abs((await input.boundingBox())!.x - box.x)).toBeLessThan(2);
    await input.press("Escape");
  }
  await page.mouse.dblclick(x, y + 150);
  await expect(input).toHaveAttribute("placeholder", "输入文字");
  await page.keyboard.insertText("第一行");
  await page.mouse.click(x + 180, y + 150);
  await expect(input).toBeFocused();
  await page.keyboard.insertText("第二行");
  await input.press("Escape");
  expect(await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements.map((e) => e.text ?? e.type))).toEqual([
    "rectangle",
    "第一行",
    "第二行"
  ]);
});

test("a short desktop rail only exposes complete tool buttons beside the picker", async ({page})=>{
  await page.goto("/");
  const bar=page.locator(".qk-board-tool-rail");
  await expect(bar.locator("button").first()).toBeVisible();
  for(const height of [844,715,640,900]){
    await page.setViewportSize({width:1260,height});
    await expect.poll(()=>bar.evaluate(node=>{
      const bounds=node.getBoundingClientRect();
      return Array.from(node.querySelectorAll("button")).filter(el=>{
        const box=el.getBoundingClientRect();
        const shown=Math.min(bounds.bottom,box.bottom)-Math.max(bounds.top,box.top);
        return shown>1 && shown<box.height-1;
      }).map(el=>el.dataset.tool);
    })).toEqual([]);
    if(height===640){
      await page.getByRole("button",{name:"全部绘图工具"}).click();
      await page.getByRole("button",{name:"分组框",exact:true}).click();
      const frame=page.getByRole("radio",{name:"分组框",exact:true});
      await expect(frame).toBeChecked();
      await expect(frame).toBeInViewport({ratio:1});
    }
  }
});
