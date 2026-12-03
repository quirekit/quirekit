import { Type } from "typebox";
import { defineWorkbookCommand } from "../../commands/definition";

/** Described commands shared by workbench, SDK, and assistant. */
export const workbookCheckboxCommands = {
  setCellCheckboxes: defineWorkbookCommand({
    description: "Adds or removes in-cell checkbox controls in an A1 range. For a whole column starting at row 3, target a range through row 1048576, for example H3:H1048576, and set initializeBlank to usedRows. The rule covers that whole range and initializes blanks with Boolean FALSE only through the worksheet's last populated row. Existing values and formulas are preserved. Use true to initialize the entire bounded target instead.",
    target: "range", category: "Insert",
    params: Type.Object({
      enabled: Type.Boolean(),
      initializeBlank: Type.Optional(Type.Union([Type.Boolean(), Type.Literal("usedRows")]))
    }, { additionalProperties: false }),
    run({ setCheckboxes }, { enabled, initializeBlank }) { setCheckboxes(enabled, enabled && (initializeBlank ?? false)); }
  }),
  toggleCellCheckboxes: defineWorkbookCommand({
    description: "Toggles editable in-cell checkboxes in a bounded A1 range. Set includeBlank to false to toggle only existing Boolean values. By default blank cells covered by a checkbox rule may be checked. If all eligible checkboxes are checked, set them to FALSE. Otherwise set them to TRUE. Leaves formulas, other inputs, merged cells and hidden cells alone.",
    target: "range", category: "Edit",
    params: Type.Object({ includeBlank: Type.Optional(Type.Boolean()) }, { additionalProperties: false }),
    run({ toggleCheckboxes }, { includeBlank }) { toggleCheckboxes(includeBlank); }
  })
};
