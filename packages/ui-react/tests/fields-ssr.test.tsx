import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import {
  QuireCheckbox, QuireCheckboxGroup, QuireEditable, QuireField, QuireFieldset, QuireInput, QuireInputNumber,
  QuireInputNumberUnit, QuirePinInput, QuireRadioGroup, QuireRating, QuireSegmented, QuireSlider, QuireSwitch,
  QuireTagsInput, QuireTextarea, QuireToggleGroup
} from "../src/fields";
import {
  QuireCalendar, QuireDateInput, QuireDatePicker, QuireDateRangePicker, QuireDateTimePicker, QuireDateTimeRangePicker,
  QuireTimeInput, QuireTimePicker, QuireTimeRangePicker
} from "../src/temporal";
import { QuireCascader, QuireCombobox, QuireTransfer, QuireTreeSelect, QuireTreeView } from "../src/collections";

const items = [{ label: "Points", value: "pt" }, { label: "Pixels", value: "px" }];
const nodes = [{ label: "Typography", id: "type", children: [{ id: "unit", label: "Unit" }] }];

test("a checkbox embedded in prose does not terminate its paragraph", () => {
  const html = renderToString(<p><QuireCheckbox label="Review" title="Review task" defaultChecked="indeterminate" />Task</p>);
  expect(html.match(/<label[^>]*>/u)?.[0]).toContain('title="Review task"');
  expect(html).toContain('type="checkbox"');
  expect(html).toContain('aria-checked="mixed"');
  expect(html).toContain('data-state="indeterminate"');
  expect(html).not.toContain("<div");
});

test("task and switch metadata and marker width belong to the control root", () => {
  for (const element of [
    <QuireCheckbox label="Task" data-qk-not-prose="" data-id="a" style={{ inlineSize: "18px" }} />,
    <QuireSwitch label="Visible" data-qk-not-prose="" data-id="a" style={{ inlineSize: "18px" }} />,
  ]) {
    const html = renderToString(element);
    const root = html.slice(0, html.indexOf(">"));
    expect(root).toContain('data-qk-not-prose=""');
    expect(root).toContain('data-id="a"');
    expect(root).toContain("inline-size:18px");
    expect(html.match(/data-id=/g)).toHaveLength(1);
  }
});

test("initial HTML renders field labels and values without a browser or portal", () => {
  const html = renderToString(<QuireFieldset legend="Typography">
    <QuireField label="Name" controlId="font"><QuireInput defaultValue="Sans" /></QuireField>
    <QuireTextarea defaultValue="Description" />
    <QuireCheckbox label="Enabled" defaultChecked="indeterminate" />
    <QuireCheckboxGroup label="Checkboxes" items={items} defaultValue={["pt"]} />
    <QuireRadioGroup label="Radios" items={items} />
    <QuireSegmented label="Units" items={items} />
    <QuireToggleGroup label="Toggles" items={items} />
    <QuireSwitch label="Visible" />
    <QuirePinInput label="Code" defaultValue="0123" />
    <QuireRating label="Rating" defaultValue={4} />
    <QuireSlider label="Zoom" defaultValue={[90]} />
    <QuireEditable label="Title" defaultValue="Styles" />
    <QuireTagsInput label="Tags" defaultValue={["Body"]} />
    <QuireInputNumber label="Lines" defaultValue="3" />
    <QuireInputNumberUnit label="Size" unitLabel="Unit" units={items} defaultUnit="pt" />
  </QuireFieldset>);
  expect(html).toContain('for="font"');
  expect(html).toContain('value="Sans"');
  expect(html).toContain('aria-checked="mixed"');
  expect(html).toContain("Description");
  expect(html).toContain("Styles");
  expect(html).not.toContain("qk-select__content");
});

test("calendar, date and time fields serialize civil values before hydration", () => {
  const html = renderToString(<>
    <QuireCalendar label="Month" defaultFocusedValue="2028-02-01" />
    <QuireDateInput label="Day" name="day" defaultValue="2028-02-29" />
    <QuireTimeInput label="Clock" name="time" defaultValue="21:25" />
    <QuireDatePicker label="Date" />
    <QuireDateRangePicker label="Period" />
    <QuireDateTimePicker label="Start" />
    <QuireDateTimeRangePicker label="Interval" />
    <QuireTimePicker label="Alarm" />
    <QuireTimeRangePicker label="Availability" />
  </>);
  expect(html).toContain('data-value="2028-02-29"');
  expect(html).toContain('value="2028-02-29"');
  expect(html).toContain('value="21:25"');
  expect(html).not.toContain("qk-picker__sheet");
});

test("selection fields render committed labels, keeping closed overlays out of initial HTML", () => {
  const html = renderToString(<>
    <QuireCombobox label="Unit" name="unit" items={items} defaultValue="pt" />
    <QuireTreeView label="Overview" nodes={nodes} defaultExpandedValue={["type"]} />
    <QuireTreeSelect label="Node" nodes={nodes} defaultValue={["unit"]} />
    <QuireCascader label="Path" nodes={nodes} defaultValue={["type", "unit"]} />
    <QuireTransfer label="Items" items={items} defaultValue={["px"]} />
  </>);
  expect(html).toContain("Typography / Unit");
  expect(html).toContain('value="pt"');
  expect(html).toContain('value="px"');
  expect(html).not.toMatch(/qk-combobox__content|qk-hierarchy-picker__popup/);
});

test("a checkbox used as a visual preview is inert and hidden on its own root", () => {
  const html = renderToString(<QuireCheckbox label="Preview" checked inert aria-hidden className="qk-preview" />);
  const root = html.slice(0,html.indexOf(">"));
  expect(root).toContain("qk-preview");
  expect(root).toContain('aria-hidden="true"');
  expect(root).toContain('inert=""');
});
