import { expect, test } from "@playwright/test";

for (const host of ["#react", "#vue"]) {
  for (const width of [1024, 390]) {
    test(host + " picker at " + width + " aborts stale saves and reports successful commits exactly once", async ({ page }) => {
      await page.setViewportSize({ width, height: 780 });
      await page.goto("/tasks.html");
      const area = page.locator(host);
      const trigger = area.getByRole("button", { name: "Pick" });
      const panel = page.getByRole("dialog");
      const log = area.locator("output");
      const reply = area.getByText("Reply");
      await trigger.click();
      await expect(panel).toBeVisible();
      expect(await panel.evaluate(node => node.closest("[data-qk-scheme]")?.getAttribute("data-qk-scheme"))).toBe("dark");
      await panel.getByText("Red", { exact: true }).click();
      await panel.getByText("Confirm").click();
      await expect(log).toHaveText("saving");
      await page.keyboard.press("Escape");
      await expect(panel).toBeVisible();
      await area.getByText("Close host").dispatchEvent("click");
      await expect(panel).toBeHidden();
      await expect(log).toContainText("aborted");
      await expect(log).toContainText("cancelled-host-close");
      await trigger.click();
      await panel.getByText("Blue", { exact: true }).click();
      await panel.getByText("Confirm").click();
      await expect(log).toHaveText(/saving,.*,saving$/);
      await reply.dispatchEvent("click");
      await expect(panel).toBeVisible();
      await expect(log).not.toContainText("committed");
      await reply.dispatchEvent("click");
      await expect(panel).toBeHidden();
      const events = (await log.innerText()).split(",");
      expect(events.filter(event => event.startsWith("committed"))).toEqual(["committed-blue"]);
      expect(events.filter(event => event.startsWith("cancelled"))).toEqual(["cancelled-host-close"]);
    });
  }
}
