import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { QuirePopoverRoot } from "../src/popover/popover";

const root = vi.hoisted(() => vi.fn<(props: unknown) => null>(() => null));
vi.mock("@ark-ui/react/popover", () => ({ Popover: { Root: root } }));

test("popover fallbacks can keep the aligned edge on either axis", () => {
  renderToStaticMarkup(<QuirePopoverRoot />);
  expect(root.mock.lastCall?.[0]).toMatchObject({ positioning: { flip: true } });
  renderToStaticMarkup(<QuirePopoverRoot flipAlignment={false} />);
  expect(root.mock.lastCall?.[0]).toMatchObject({ positioning: { flip: ["top-start"], slide: true } });
  renderToStaticMarkup(<QuirePopoverRoot placement="left-end" flipAlignment={false} />);
  expect(root.mock.lastCall?.[0]).toMatchObject({ positioning: { flip: ["right-end"] } });
  renderToStaticMarkup(<QuirePopoverRoot flipAlignment={false} positioning={{ placement: "right-start" }} />);
  expect(root.mock.lastCall?.[0]).toMatchObject({ positioning: { flip: ["left-start"] } });
  renderToStaticMarkup(<QuirePopoverRoot flipAlignment={false} positioning={{ flip: false }} />);
  expect(root.mock.lastCall?.[0]).toMatchObject({ positioning: { flip: false } });
});
