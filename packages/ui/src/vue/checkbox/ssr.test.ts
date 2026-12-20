import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { expect, it } from "vitest";
import Checkbox from "./checkbox.vue";

it("keeps a task marker inside its paragraph when HTML is parsed", async () => {
  const app = createSSRApp({
    render: () => h("p", [h(Checkbox, { label: "Review", defaultChecked: "indeterminate" }), "Task"])
  });
  const html = await renderToString(app);
  expect(html).toContain('type="checkbox"');
  expect(html).toContain('aria-checked="mixed"');
  expect(html).toContain('data-state="indeterminate"');
  expect(html).not.toContain("<div");
});
