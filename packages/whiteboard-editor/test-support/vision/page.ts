import type { Page } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { appointments } from "./handwriting";

const modelPath = fileURLToPath(new URL("../../../whiteboard/src/index.ts", import.meta.url));

/** @param page - Fresh standalone board. @param host - Selected model server.
 * @param copies - Number of appointments. @param scope - Actual page or a selection with overlapping excluded text.
 * @returns Handwritten objects in paint order. */
export async function fillPage(page: Page, host: string, copies: number, scope: "page" | "selection" = "selection") {
  await page.addInitScript(url => {
    localStorage.setItem("quirekit.ai.pi-provider-settings.v4", JSON.stringify({
      version: 4, mode: "host", profiles: [], defaultProfileId: "", hostUrl: url
    }));
  }, host);
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  const sample = appointments(copies);
  await page.evaluate(async ({ sample, modelPath, scope }) => {
    const { createWhiteboardElement, createWhiteboardDocument } = await import(/* @vite-ignore */ "/@fs" + modelPath);
    const board = window.whiteboardDemo!;
    const scene = createWhiteboardDocument("large-page").scene;
    const elements = sample.map(o => ({ ...createWhiteboardElement(o.id, o.type), ...o }));
    if (scope === "selection") elements.push({ ...createWhiteboardElement("excluded", "text"), text: "OUTSIDE_SCOPE", x: 40, y: 110 });
    await board.importScene(JSON.stringify({ ...scene, elements }));
    if (scope === "selection") board.commands.selectObjects(sample.map(o => o.id));
  }, { sample, modelPath, scope });
  return sample;
}
