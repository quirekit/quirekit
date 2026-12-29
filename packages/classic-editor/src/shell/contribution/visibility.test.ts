import { describe, expect, it, vi } from "vitest";
import type {
  ClassicEditorBehavior,
  ClassicEditorContribution,
  ClassicEditorRenderContext
} from "../../types";
import { filterVisibleClassicEditorContributions, selectVisibleClassicEditorContributions } from "./visibility";

describe("Classic Editor mounted contribution visibility", () => {
  it("distinguishes missing capability from a temporarily disabled command", () => {
    const installedBehavior: ClassicEditorBehavior = { execute: () => true };
    const missingBehavior: ClassicEditorBehavior = { execute: () => true };
    const availability = vi.fn(
      (behavior: ClassicEditorBehavior) => behavior !== missingBehavior
    );
    const contributions: readonly ClassicEditorContribution[] = [
      {
        kind: "ribbon-control",
        groupId: "test",
        id: "installed",
        label: "Installed",
        behavior: installedBehavior
      },
      {
        kind: "ribbon-control",
        groupId: "test",
        id: "missing",
        label: "Missing",
        behavior: missingBehavior
      },
      {
        kind: "status-item",
        id: "conditional",
        when: () => false,
        render: () => null
      }
    ];
    const context = {
      instance: { isContributionAvailable: availability }
    } as unknown as ClassicEditorRenderContext;

    expect(filterVisibleClassicEditorContributions(contributions, context)
      .map((contribution) => contribution.id)).toEqual(["installed"]);
    expect(availability).toHaveBeenCalledTimes(2);
  });

  it("shows only document operations implemented by the referenced service", () => {
    const contributions: readonly ClassicEditorContribution[] = [
      {
        kind: "document-service",
        id: "json.import",
        menuId: "import",
        menuLabel: "Import",
        label: "JSON",
        service: "json",
        operation: "import"
      },
      {
        kind: "document-service",
        id: "json.export",
        menuId: "export",
        menuLabel: "Export",
        label: "JSON",
        service: "json",
        operation: "export"
      }
    ];
    const context = {
      instance: {
        registry: {
          services: new Map([[
            "json",
            {
              id: "json",
              label: "JSON",
              format: { id: "json", extensions: [".json"], mimeTypes: [] },
              import: () => undefined
            }
          ]])
        }
      }
    } as unknown as ClassicEditorRenderContext;

    expect(filterVisibleClassicEditorContributions(contributions, context)
      .map((contribution) => contribution.id)).toEqual(["json.import"]);
  });

  it("returns the same list while the visible contributions are unchanged", () => {
    let extraVisible = false;
    const contributions: readonly ClassicEditorContribution[] = [
      { kind: "status-item", id: "always", render: () => null },
      { kind: "status-item", id: "sometimes", when: () => extraVisible, render: () => null },
      { kind: "ribbon-tab", id: "home", label: "Home" }
    ];
    /** @returns A fresh context, as published for every accepted editor state. */
    const context = () => ({ instance: { isContributionAvailable: () => true } }) as unknown as ClassicEditorRenderContext;

    const all = filterVisibleClassicEditorContributions(contributions, context());
    const status = selectVisibleClassicEditorContributions(contributions, context(), "status-item");
    expect(filterVisibleClassicEditorContributions(contributions, context())).toBe(all);
    expect(selectVisibleClassicEditorContributions(contributions, context(), "status-item")).toBe(status);
    expect(selectVisibleClassicEditorContributions(contributions, context(), "ribbon-tab")).not.toBe(status);

    extraVisible = true;
    const widened = selectVisibleClassicEditorContributions(contributions, context(), "status-item");
    expect(widened).not.toBe(status);
    expect(widened.map(item => item.id)).toEqual(["always", "sometimes"]);
    expect(filterVisibleClassicEditorContributions(contributions, context()).map(item => item.id)).toEqual(["always", "sometimes", "home"]);
    expect(selectVisibleClassicEditorContributions(contributions, context(), "status-item")).toBe(widened);
  });
});
