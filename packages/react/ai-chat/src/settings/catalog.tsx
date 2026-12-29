import { useState } from "react";
import { providerModelCatalog, providerModelContext, toggleProviderModel, type QuireAiProviderCheck,
  type QuireAiProviderModelInfo, type quireAiProviderText } from "@quirekit/ai-assistant/headless";
import { QuireButton, QuireCheckbox, QuireIcon, QuireInput } from "@quirekit/ui-react";

/** @param props - Selected model draft and latest provider response. @returns Editable model list in configured order. */
export function ModelCatalog({ models, check, paired, managed, t, update, lookup }: {
  models: readonly QuireAiProviderModelInfo[]; check: QuireAiProviderCheck | undefined;
  paired: boolean; managed: boolean; t: ReturnType<typeof quireAiProviderText>;
  update: (next: QuireAiProviderModelInfo[]) => void; lookup: () => void;
}) {
  const [filter, search] = useState(""), [id, type] = useState("");
  const { shown, searchable } = providerModelCatalog(models, check, filter);
  /** @param model - Offered or manually added model. @param selected - Whether to keep it. */
  function toggle(model: QuireAiProviderModelInfo, selected: boolean): void {
    const next = toggleProviderModel(models, model, selected);
    if (next) update(next);
  }
  return <div className="qk-ai-model-catalog qk-layout-field">
    <div className="qk-ai-model-catalog__head qk-layout-row">
      <span className="qk-ai-model-catalog__title">{t("models")}</span>
      <span className="qk-ai-model-catalog__hint">{t("modelsHint")}</span>
      {!managed && <QuireButton size="sm" variant="ghost" busy={check?.status === "testing"} onClick={lookup}>{t("fetch")}</QuireButton>}
    </div>
    {searchable && <QuireInput size="sm" width="100%" aria-label={t("filter")} placeholder={t("filter")}
      value={filter} onValueChange={search} leading={<QuireIcon name="search" size={16}/>}/>}
    {shown.length ? <div className="qk-ai-model-catalog__list" role="group" aria-label={t("models")}>
      {shown.map(item => <QuireCheckbox key={item.id} size="sm" checked={models.some(model => model.id === item.id)}
        label={item.id} {...item.contextWindowTokens && {description:providerModelContext(item.contextWindowTokens,t("context"))}}
        onCheckedChange={value => toggle(item, value === true)}/>)}
    </div> : <p className="qk-ai-model-catalog__empty">{t(paired ? "noModels" : managed ? "manual" : "empty")}</p>}
    {!paired && <form className="qk-ai-model-catalog__add" onSubmit={event => {
      event.preventDefault();
      toggle({ id: id.trim() }, true);
      type("");
    }}>
      <QuireInput size="sm" width="min(100%, 240px)" value={id} onValueChange={type} spellCheck={false}
        aria-label={t("enterId")} placeholder={t("modelId")}/>
      <QuireButton type="submit" size="sm" variant="outline" color="neutral" leading={<QuireIcon name="plus" size={16}/>}
        disabled={!id.trim()}>{t("addModel")}</QuireButton>
    </form>}
  </div>;
}
