import { expect, test } from "@playwright/test";

test("#react forwards refs and detaches removed file and message nodes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/refs.html");
  await page.getByRole("button", { name: "Edit quantity" }).click();
  await expect(page.getByRole("spinbutton", { name: "Quantity" })).toBeFocused();
  const find = page.getByRole("button", { name: "Find first message" });
  await find.click();
  await expect(page.locator("output")).toHaveText("true");
  await page.locator('[data-attachment-id="a"] button').press("Enter");
  await expect(page.locator('[data-attachment-id="b"] button')).toBeFocused();
  await find.click();
  await expect(page.locator("output")).toHaveText("false");
  const cards = page.locator(".qk-carousel__card-body");
  await expect(cards.first()).toHaveJSProperty("inert", false);
  await expect(cards.last()).toHaveJSProperty("inert", true);
  expect(errors).toEqual([]);
});
