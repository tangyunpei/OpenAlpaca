/**
 * The live ⌘K catalogue (DESIGN_SPEC §3.33, §4.4).
 *
 * `buildCommands` is pure; this is the one place that binds it to the app, so
 * the palette's rows and the globally bound shortcuts are the *same* list. Two
 * separate assemblies would let a shortcut exist with no row — or, worse, let
 * two `window` listeners run one command twice.
 *
 * `pendingConfirmation` defaults to the chat lane's published confirmation.
 * Passing it explicitly overrides that — the palette's tests do, and so could a
 * host that owns the confirmation itself.
 *
 * The `Approve` row is drawn for one request and checks, when it runs, that
 * this request is still the one pending — the published one, or the latest
 * override — before it does anything (N-GUI-3). A row kept from an earlier
 * render is inert: nothing is dispatched and the palette stays open.
 */

import { useCallback, useLayoutEffect, useMemo, useRef } from "react";

import { useTasks } from "@/hooks/useTasks";
import { useConfirmationStore } from "@/stores/confirmation";
import { useUiStore } from "@/stores/ui";

import { buildCommands, type Command } from "./commands";

/** What the `Approve` row needs; the rest of the confirmation is irrelevant. */
export interface PendingConfirmation {
  toolName: string;
  /** The hidden characters the whole request holds — its card's count. */
  hidden: number;
  /** How many prompts are pending: the row answers the oldest. */
  count: number;
  /** The request the row is drawn for, checked again before it approves. */
  requestId: string;
  onApprove: () => void;
}

export function useCommandCatalog(
  pendingConfirmation?: PendingConfirmation | null,
): Command[] {
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const setView = useUiStore((s) => s.setView);
  const setSettingsSection = useUiStore((s) => s.setSettingsSection);
  const setSteerTarget = useUiStore((s) => s.setSteerTarget);
  const toggleDense = useUiStore((s) => s.toggleDense);

  // `status: "active"` is the daemon's `queued|running|paused` list mode — the
  // same set the rail calls "Running now". The first row is the steer target.
  const activeTasks = useTasks({ status: "active" });
  const firstActive = activeTasks.data?.[0];
  const activeRunId = firstActive?.id ?? null;
  const activeRunTitle = firstActive?.title ?? null;

  const published = useConfirmationStore((s) => s.pending);
  const confirmation =
    pendingConfirmation !== undefined
      ? pendingConfirmation
      : published === null
        ? null
        : {
            toolName: published.toolName,
            hidden: published.hidden,
            count: published.count,
            requestId: published.requestId,
            onApprove: published.approve,
          };

  // The latest override, written after each commit (never during render), so
  // a row kept from an earlier render is checked against it.
  const overridden = pendingConfirmation !== undefined;
  const overrideRequestId = pendingConfirmation?.requestId ?? null;
  const latestOverride = useRef({ overridden, requestId: overrideRequestId });
  useLayoutEffect(() => {
    latestOverride.current = { overridden, requestId: overrideRequestId };
  }, [overridden, overrideRequestId]);

  /** The request pending now: the latest override's, else the published one. */
  const currentRequestId = useCallback((): string | null => {
    const latest = latestOverride.current;
    return latest.overridden
      ? latest.requestId
      : (useConfirmationStore.getState().pending?.requestId ?? null);
  }, []);

  const toolName = confirmation?.toolName;
  const hidden = confirmation?.hidden ?? 0;
  const count = confirmation?.count ?? 1;
  const requestId = confirmation?.requestId;
  const onApprove = confirmation?.onApprove;

  return useMemo(
    () =>
      buildCommands({
        activeRun:
          activeRunId === null || activeRunTitle === null
            ? null
            : { id: activeRunId, title: activeRunTitle },
        pendingConfirmation:
          toolName === undefined ||
          requestId === undefined ||
          onApprove === undefined
            ? null
            : {
                toolName,
                hidden,
                count,
                requestId,
                approve: () => {
                  // Verified before dispatch: a request no longer pending
                  // is never approved, and nothing else is either.
                  if (currentRequestId() !== requestId) return;
                  setPaletteOpen(false);
                  onApprove();
                },
              },
        goChat: () => {
          setPaletteOpen(false);
          setView("chat");
        },
        goWork: () => {
          setPaletteOpen(false);
          setView("work");
        },
        goLibrary: () => {
          setPaletteOpen(false);
          setView("library");
        },
        goMemory: () => {
          setPaletteOpen(false);
          setView("memory");
        },
        goSettingsSection: (sectionId) => {
          setPaletteOpen(false);
          setView("settings");
          setSettingsSection(sectionId);
        },
        steerRun: (runId) => {
          setPaletteOpen(false);
          setSteerTarget(runId, "steer");
        },
        toggleDense: () => {
          setPaletteOpen(false);
          toggleDense();
        },
      }),
    [
      activeRunId,
      activeRunTitle,
      count,
      currentRequestId,
      hidden,
      onApprove,
      requestId,
      setPaletteOpen,
      setSettingsSection,
      setSteerTarget,
      setView,
      toggleDense,
      toolName,
    ],
  );
}
