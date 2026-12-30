import { expect, test } from "@playwright/test";

test("a deliberate shape conversion is editable, reversible and survives saving", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 350, box.y + 260);
  await page.mouse.down();
  for (const [x, y] of [[620, 262], [618, 410], [351, 412], [350, 261]] as const) {
    await page.mouse.move(box.x + x, box.y + y, { steps: 12 });
  }
  await page.mouse.up();
  const scene = () => page.evaluate(() => window.whiteboardDemo!.getScene());
  const original = await scene();
  expect(original.elements[0]!.type).toBe("freedraw");
  await page.evaluate(() => window.whiteboardDemo!.commands.selectAll());
  await page.getByRole("button", { name: "更多选区操作" }).click();
  await page.getByRole("menuitem", { name: "转为标准图形" }).click();
  const result = await scene();
  expect(result.elements).toHaveLength(1);
  expect(result.elements[0]).toMatchObject({ type: "rectangle", id: original.elements[0]!.id });
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  expect(await scene()).toEqual(original);
  await page.evaluate(async json => { await window.whiteboardDemo!.importScene(json); }, JSON.stringify(result));
  expect(await scene()).toEqual(result);
  await page.evaluate(() => {
    const commands = window.whiteboardDemo!.commands;
    commands.selectAll();
    commands.moveSelection({ dx: 12, dy: 0 });
  });
  expect((await scene()).elements[0]!.x).toBe(Number(result.elements[0]!.x) + 12);
});
