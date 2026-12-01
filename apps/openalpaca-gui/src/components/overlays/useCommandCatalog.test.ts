/**
 * The palette's `Approve` row checks, when it runs, that the request it was
 * drawn for is still the one pending (N-GUI-3): a row kept from an earlier
 * render approves nothing. Fake callbacks only — no live approval.
 */

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useConfirmationStore } from "@/stores/confirmation";
import { useUiStore } from "@/stores/ui";

import type { Command } from "./commands";
import {
  useCommandCatalog,
  type PendingConfirmation,
} from "./useCommandCatalog";

vi.mock("@/hooks/useTasks", () => ({
  useTasks: () => ({ data: [] }),
}));

function pending(requestId: string, approve: () => void) {
  return {
    toolName: "shell_execute",
    hidden: 0,
    count: 1,
    runId: null,
    requestId,
    approve,
    deny: vi.fn(),
  };
}

function approveRow(commands: readonly Command[]): Command {
  const row = commands.find((command) => command.group === "Approve");
  if (row === undefined) throw new Error("no Approve row");
  return row;
}

beforeEach(() => {
  useConfirmationStore.setState({ pending: null });
  useUiStore.setState({ paletteOpen: true });
});

describe("useCommandCatalog — the Approve row's check before it approves", () => {
  it("does not approve from a row drawn for a request that is no longer pending", () => {
    const first = vi.fn();
    const second = vi.fn();
    useConfirmationStore.setState({ pending: pending("req-1", first) });
    const { result } = renderHook(() => useCommandCatalog());
    const kept = approveRow(result.current);

    act(() => {
      useConfirmationStore.setState({ pending: pending("req-2", second) });
    });
    act(() => kept.run());

    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });

  it("approves from the row drawn for the request still pending, and closes the palette", () => {
    const approve = vi.fn();
    useConfirmationStore.setState({ pending: pending("req-1", approve) });
    const { result } = renderHook(() => useCommandCatalog());

    act(() => approveRow(result.current).run());

    expect(approve).toHaveBeenCalledOnce();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("does not approve from a row drawn for an override that has since changed", () => {
    const first = vi.fn();
    const second = vi.fn();
    const override = (requestId: string, onApprove: () => void) => ({
      toolName: "shell_execute",
      hidden: 0,
      count: 1,
      requestId,
      onApprove,
    });
    const { result, rerender } = renderHook(
      (props: PendingConfirmation) => useCommandCatalog(props),
      { initialProps: override("req-1", first) },
    );
    const kept = approveRow(result.current);

    rerender(override("req-2", second));
    act(() => kept.run());

    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });
});
