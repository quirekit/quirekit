import { readApi } from "./api.mjs";

/** @param component - Public component name. @param prop - Vue property. @returns Matching JSX property. */
function property(component, prop) {
  if (prop === "modelValue") return component === "QuireToolbarToggle" ? "pressed" : "value";
  return ({ srcset: "srcSet", crossorigin: "crossOrigin", fetchpriority: "fetchPriority", referrerpolicy: "referrerPolicy",
    autocomplete: "autoComplete", minlength: "minLength", maxlength: "maxLength" })[prop] ?? prop;
}

/** @param name - State or event name. @returns React callback prefix and event name. */
function handler(name) {
  return "on" + name.replace(/(^|-)(\w)/g, (_, __, letter) => letter.toUpperCase());
}

/** @param vue - Built Vue adapter. @param api - JSX inputs by component.
 * @returns Public props and events without corresponding JSX inputs. */
export function missingInputs(vue, api = readApi(true)) {
  const missing = [];
  for (const [component, keys] of api) {
    const { props = {}, emits = [] } = vue[component];
    const available = new Set(keys);
    for (const name of Object.keys(props)) {
      // Vue's compiler adds v-model modifiers. React native attributes use camelCase.
      if (name.endsWith("Modifiers")) continue;
      if (!available.has(property(component, name))) missing.push(component + "." + name);
    }
    for (const event of Array.isArray(emits) ? emits : Object.keys(emits)) {
      // Ark publishes the highlighted value as the first argument of its highlight event.
      const name = event === "update:highlightedValue" ? "highlightChange"
        : event.startsWith("update:") ? property(component, event.slice(7)) + "Change" : event;
      if (!keys.includes(handler(name))) missing.push(component + "." + event + " -> " + handler(name));
    }
  }
  return missing;
}
