import { QuireIcon, QuireIconButton, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui-react";

/** @param props - Accessible command with its matching compact tooltip. @returns One field action. */
export function PropertyAction({ label, icon, primary, ...button }: {
  label: string; icon: string; primary?: boolean; className?: string; "aria-expanded"?: boolean; onClick: () => void;
}) {
  return <QuireTooltipRoot>
    <QuireTooltipTrigger asChild>
      <QuireIconButton {...button} label={label} size="sm" variant={primary ? "soft" : "ghost"} color={primary ? "primary" : "neutral"}>
        <QuireIcon name={icon}/>
      </QuireIconButton>
    </QuireTooltipTrigger>
    <QuireTooltipContent content={label}/>
  </QuireTooltipRoot>;
}

/** @param props - Localized save and cancel actions. @returns Commands shared by new and existing fields. */
export function PropertyActions({ text, form }: {
  text: { save: string; cancel: string }; form: { save: () => void; close: () => void };
}) {
  return <div className="md-properties__actions">
    <PropertyAction label={text.save} icon="check" primary onClick={form.save}/>
    <PropertyAction label={text.cancel} icon="close" onClick={form.close}/>
  </div>;
}
