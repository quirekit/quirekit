import { expect, test } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const input = process.env.QK_MODE_FIXTURES;
const host = process.env.QK_WHITEBOARD_VISION_HOST;

for (const [name, draft, selected] of [
  ["minutes-1440","minutes-1440",["b"]],
  ["mixed","mixed-native",["line-2"]]
] as const) {
  test("open a desktop " + name + " copy offline and re-export the same citations", async ({ page }) => {
    const directory = process.env.QK_MODE_NATIVE;
    test.skip(!directory, "Requires the saved desktop variants");
    const path=join(directory!,draft+".qnote");
    const original=JSON.parse(await readFile(path,"utf8")).note;
    await page.goto("/");
    await page.waitForFunction(() => !!window.whiteboardDemo);
    await page.evaluate(async scene=>{
      const board=window.whiteboardDemo!;
      await board.importScene(scene);
      board.commands.openPanel("pageNotes");
    },await readFile(join(directory!,name+".qboard"),"utf8"));
    const pane=page.locator(".qk-board-extension");
    const button=(name:string)=>pane.getByRole("button",{name,exact:true});
    const picker=page.waitForEvent("filechooser");
    await button("导入笔记").click();
    await page.context().setOffline(true);
    await (await picker).setFiles(path);
    await expect(pane).toContainText("原迹与本页匹配");
    await button("保存副本").click();
    if (name==="mixed") {
      await expect(pane.locator("p").filter({hasText:"Review A7"})).toHaveCount(2);
    } else {
      await expect(pane.getByRole("checkbox")).toBeChecked();
      await expect(pane).toContainText("LOCAL-ONLY");
    }
    await button("导出笔记").click();
    const download=page.waitForEvent("download");
    await button("可编辑笔记（含原迹关联）").click();
    const copy=join(directory!,draft+"-returned.qnote");
    await (await download).saveAs(copy);
    const after=JSON.parse(await readFile(copy,"utf8")).note;
    expect(after.variant).toBe(original.variant);
    expect(after.edited).toEqual(original.edited);
    expect(after.links).toEqual(original.links);
    expect(after.source.items).toEqual(original.source.items);
    await pane.locator("p").last().click();
    await button("定位原迹").click();
    await expect(pane).toBeHidden();
    expect(await page.evaluate(()=>window.whiteboardDemo!.getSelectedIds!())).toEqual(selected);
  });
}

test("a literal mixed-page reading keeps repeated rows and never uploads the corrected note", async ({ page }) => {
  test.skip(!input || !host, "Requires a local provider and the synthetic handwritten 31-stroke fixture");
  test.setTimeout(200_000);
  expect(host).toMatch(/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/u);
  const raw = JSON.parse(await readFile(join(input!, "source.qboard"), "utf8"));
  expect(raw.elements).toHaveLength(31);
  for (const i of [1,2]) raw.elements.push({
    type:"text", id:"line-"+i, x:40, y:320+i*58, width:320, height:42, fontSize:32,
    text:"Review A7", originalText:"Review A7", version:1,versionNonce:i
  });
  await writeFile(join(input!,"mixed.qboard"),JSON.stringify(raw));
  await page.addInitScript(url => {
    localStorage.setItem("quirekit.ai.pi-provider-settings.v4",JSON.stringify({
      version:4,mode:"host",profiles:[],defaultProfileId:"",hostUrl:url
    }));
  },host);
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async value => { await window.whiteboardDemo!.importScene(value); }, JSON.stringify(raw));
  const sizes: number[] = [];
  await page.route(host + "/v1/messages", async route => {
    const body = route.request().postData()!;
    sizes.push(Buffer.byteLength(body));
    if (/LOCAL-ONLY/u.test(body) || sizes.at(-1)! > 262144) return route.abort();
    await route.continue();
  });
  const pane = page.locator(".qk-board-extension");
  const button = (name:string) => pane.getByRole("button",{ name,exact:true });
  await page.getByRole("button",{name:"AI 整理成笔记",exact:true}).click();
  await expect(pane.locator("h1")).toBeVisible({timeout:85000});
  await pane.locator("h1").click();
  await page.keyboard.press("End");
  await page.keyboard.insertText(" LOCAL-ONLY");
  await button("整理方式").click();
  const start=Date.now();
  await button("原文转写").click();
  await expect(button("保存副本").or(pane.getByRole("alert"))).toBeVisible({ timeout:85000 });
  const preview=await pane.innerText();
  console.log(JSON.stringify({preview,sizes,elapsed:Date.now()-start}));
  await page.screenshot({path:join(input!,"mixed-web.png")});
  await button("保存副本").click();
  await expect(pane.locator("h1")).toHaveText("原文转写");
  const body=await pane.locator("p").allTextContents();
  expect(body.join(" ")).toMatch(/周五\s*14[:：]30/u);
  expect(body.join(" ")).toContain("回访");
  expect(body.filter(line => line==="Review A7")).toHaveLength(2);
  await button("导出笔记").click();
  const download=page.waitForEvent("download");
  await button("可编辑笔记（含原迹关联）").click();
  const path=join(input!,"mixed-web.qnote");
  await (await download).saveAs(path);
  const note=JSON.parse(await readFile(path,"utf8")).note;
  expect(note.variant).toBe("transcript");
  const refs=note.content.content.filter((b:{content:{text:string}[]})=>b.content[0]?.text==="Review A7")
    .map((b:{attrs:{blockId:string}})=>note.links[b.attrs.blockId]);
  expect(refs).toEqual([[32],[33]]);
  await button("本页笔记").click();
  await expect(pane.getByRole("button",{name:/LOCAL-ONLY/u})).toBeVisible();
});
