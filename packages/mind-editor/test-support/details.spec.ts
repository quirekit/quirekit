import { expect, test } from "@playwright/test";
import { mainToolbarButton, pickTopic } from "./topics";

test("content panel stores literal notes, links, priority and normalized local images", async ({ page }, info) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto("/"); const nodes = page.locator(".smm-node"); await expect(nodes).toHaveCount(14);
  await pickTopic(page, "本周计划"); await mainToolbarButton(page, "标记…").click();
  await page.getByRole("radio", { name: "优先级 1", exact: true }).click();
  await mainToolbarButton(page, "备注…").click();
  await page.getByRole("textbox", { name: "主题链接", exact: true }).fill("https://example.com/plan");
  await page.getByRole("textbox", { name: "主题备注", exact: true }).fill("会议前复核\n<script>纯文本</script>");
  await page.getByRole("button", { name: "应用主题内容", exact: true }).click();
  await expect(page.locator(".smm-node-note")).toHaveCount(1);
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 900; canvas.height = 450;
    const context = canvas.getContext("2d")!; context.fillStyle = "#4855ec"; context.fillRect(0, 0, 900, 450);
    context.fillStyle = "white"; context.font = "60px sans-serif"; context.fillText("QK", 360, 250); return canvas.toDataURL().split(",")[1]!;
  });
  await page.getByRole("complementary", { name: "主题内容", exact: true }).locator('input[type="file"]').setInputFiles({ name: "计划.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByRole("button", { name: "替换主题图片", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /保存到本机/ }).click();
  await expect(page.getByRole("button", { name: "已保存到本机", exact: true })).toBeVisible();
  const source = await page.evaluate(() => JSON.parse(localStorage.getItem("quirekit-mind-editor-preview-v1")!));
  expect(source.version).toBe(5); expect(source.root.children[0].details).toMatchObject({ link: "https://example.com/plan", marker: "priority-1", image: { width: 256, height: 128, alt: "计划.png" } });
  await page.getByRole("combobox", { name: "图片显示宽度", exact: true }).click();
  await page.getByRole("option", { name: "192 px", exact: true }).click();
  await expect(page.locator(".smm-node image")).toHaveAttribute("width", "192");
  await expect(page.locator("[data-icon-missing]")).toHaveCount(0);
  await page.getByRole("button", { name: "适应画布", exact: true }).click();
  await page.screenshot({ path: info.outputPath("topic-details.png") });
  await page.getByRole("button", { name: "移除主题图片", exact: true }).click();
  await expect(page.locator(".smm-node image")).toHaveCount(0);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(page.locator(".smm-node image")).toHaveCount(1);
  await page.reload(); await expect(page.locator(".smm-node image")).toHaveCount(1);
  await pickTopic(page, "本周计划"); await mainToolbarButton(page, "备注…").click();
  await expect(page.getByRole("textbox", { name: "主题备注", exact: true })).toHaveValue("会议前复核\n<script>纯文本</script>");
  expect(errors).toEqual([]);
});

test("a delayed image upload never writes to a newly selected topic", async ({ page }) => {
  await page.goto("/"); const nodes = page.locator(".smm-node"); await expect(nodes).toHaveCount(14);
  await pickTopic(page, "本周计划"); await mainToolbarButton(page, "备注…").click();
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 20; canvas.height = 10;
    const data = canvas.toDataURL().split(",")[1]!;
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      const original = decode.call(this);
      if (!this.src.startsWith("blob:")) return original;
      return original.then(() => new Promise<void>(resolve => { Object.assign(window, { releaseMindImage: resolve }); }));
    };
    return data;
  });
  await page.getByRole("complementary", { name: "主题内容", exact: true }).locator('input[type="file"]').setInputFiles({ name: "迟到.png", mimeType: "image/png", buffer: Buffer.from(image, "base64") });
  await expect(page.getByRole("button", { name: "正在读取图片…", exact: true })).toBeVisible();
  await page.waitForFunction(() => "releaseMindImage" in window);
  await nodes.filter({ hasText: /^周工作总结$/ }).click();
  await page.evaluate(() => (window as unknown as { releaseMindImage(): void }).releaseMindImage());
  await expect(page.getByRole("button", { name: "添加主题图片", exact: true })).toBeEnabled();
  await expect(page.locator(".smm-node image")).toHaveCount(0);
});

test("topics take labels typed one by one and one marker per group, all drawn on the map", async ({ page }) => {
  await page.goto("/"); await expect(page.locator(".smm-node")).toHaveCount(14);
  await pickTopic(page, "本周计划"); await mainToolbarButton(page, "标签…").click();
  const labels = page.getByRole("complementary", { name: "主题内容", exact: true }).locator('[data-mind-field="labels"] input:not([hidden])');
  await expect(labels).toBeFocused();
  await labels.pressSequentially("回归"); await labels.press("Enter");
  await labels.pressSequentially("P0，"); await expect(labels).toHaveValue("");
  // A picked marker is committed without the apply button; picking another of its group replaces it.
  const topic = page.locator(".smm-node").filter({ hasText: "本周计划" });
  await mainToolbarButton(page, "标记…").click();
  await expect(page.getByRole("complementary", { name: "标记", exact: true })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "主题内容", exact: true })).toHaveCount(0);
  // Applying a pick neither disables the panel nor drops the selection toolbar for a frame.
  await page.evaluate(() => {
    const seen: string[] = (window as unknown as { __flash: string[] }).__flash = [];
    const check = (): void => {
      if (document.querySelector(".qk-mind-editor__markers button:disabled")) seen.push("disabled");
      if (!document.querySelector('[aria-label="选中内容的操作"]')) seen.push("toolbar");
    };
    new MutationObserver(check).observe(document.body, { subtree: true, childList: true, attributes: true });
  });
  await page.getByRole("radio", { name: "蓝色旗帜", exact: true }).click();
  await expect(page.getByRole("radio", { name: "蓝色旗帜", exact: true })).toHaveAttribute("aria-checked", "true");
  expect(await page.evaluate(() => (window as unknown as { __flash: string[] }).__flash)).toEqual([]);
  await page.getByRole("radio", { name: "红色旗帜", exact: true }).click();
  await expect(page.getByRole("radio", { name: "红色旗帜", exact: true })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radio", { name: "蓝色旗帜", exact: true })).toHaveAttribute("aria-checked", "false");
  for (const name of ["完成一半", "黄色星星", "灵感", "优先级 6"]) await page.getByRole("radio", { name, exact: true }).click();
  await page.getByRole("radio", { name: "灵感", exact: true }).click();
  await expect(topic.locator("svg circle[fill='#e5484d']")).toHaveCount(1);
  await expect(topic.locator("svg circle[fill='#e2a300']")).toHaveCount(1);
  await expect(topic).toContainText("回归"); await expect(topic).toContainText("P0");
  await page.getByRole("button", { name: /保存到本机/ }).click();
  await expect(page.getByRole("button", { name: "已保存到本机", exact: true })).toBeVisible();
  const source = await page.evaluate(() => JSON.parse(localStorage.getItem("quirekit-mind-editor-preview-v1")!));
  expect(source.version).toBe(9);
  expect(source.root.children[0].details).toEqual({ marker: "priority-6", flag: "flag-red", labels: ["回归", "P0"], task: "task-half", star: "star-yellow" });
  await expect(topic.locator("svg circle[fill='#e5484d']")).toHaveCount(1);
});

test("host kinds and suggested labels are offered, and advanced fields stay folded until needed", async ({ page }) => {
  await page.goto("/"); await expect(page.locator(".smm-node")).toHaveCount(14);
  await pickTopic(page, "本周计划"); await mainToolbarButton(page, "主题内容").click();
  const panel = page.getByRole("complementary", { name: "主题内容", exact: true });
  const kind = panel.getByRole("combobox", { name: "主题类型", exact: true });
  await expect(kind).toBeHidden();
  await panel.getByRole("group", { name: "常用标签", exact: true }).getByRole("button", { name: "回归", exact: true }).click();
  await panel.getByRole("button", { name: /^高级/ }).click();
  await kind.click();
  await expect(page.getByRole("option", { name: /^步骤/ })).toContainText("step");
  await kind.fill("Bad Kind"); await kind.press("Enter");
  await expect(panel.getByRole("alert")).toContainText("小写字母");
  await kind.fill("用例"); await page.getByRole("option", { name: /^用例/ }).click();
  await panel.getByRole("button", { name: "应用主题内容", exact: true }).click();
  const topic = page.locator(".smm-node").filter({ hasText: "本周计划" });
  await expect(topic).toContainText("用例"); await expect(topic).toContainText("回归");
  await page.getByRole("button", { name: /保存到本机/ }).click();
  await expect(page.getByRole("button", { name: "已保存到本机", exact: true })).toBeVisible();
  const source = await page.evaluate(() => JSON.parse(localStorage.getItem("quirekit-mind-editor-preview-v1")!));
  expect(source.root.children[0].details).toMatchObject({ kind: "case", labels: ["回归"] });
});
