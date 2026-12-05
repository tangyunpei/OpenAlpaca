/**
 * The pending tool confirmation, published out of the chat lane (§4.4, §4.5).
 *
 * Three surfaces outside the chat view need to know that the lane is blocked:
 *
 *   `useGlobalKeys`   the last rung of the Escape ladder
 *   `CommandPalette`  the conditional `Approve pending <tool>` row
 *   `NavRail`         the red lane bar on the run holding the confirmation
 *
 * The chat session owns the state; routing it through the app root as props
 * would mean lifting the whole SSE session above the lazy view boundary. This
 * one-slot registry is the seam instead: `ChatView` publishes while blocked and
 * clears on resolve or unmount, and the three consumers read.
 *
 * It is deliberately *not* part of `useUiStore`: the entries carry callbacks
 * bound to a live stream, so nothing here is persistable or restorable, and
 * mixing it into the view-state store would invite someone to try.
 */

import { useEffect } from "react";
import { create } from "zustand";

export interface PendingToolConfirmation {
  /** The tool the daemon is waiting on. */
  toolName: string;
  /**
   * The hidden characters its whole request holds — the card's count — which
   * the palette's `Approve pending <tool>` row says beside the name.
   */
  hidden: number;
  /**
   * How many prompts are pending. The composer and the palette's row answer
   * the oldest — this one — and the row says so when there are more.
   */
  count: number;
  /**
   * The run holding it — the `task_id` the confirmation frame carries, with
   * `agent_status`'s `agent_id → current_task_id` as the fallback for a frame
   * that has none. `null` when neither answers, rather than a guess.
   */
  runId: string | null;
  /**
   * The request this slot answers (N-GUI-3). The palette's `Approve` row is
   * drawn for it and checks it is still this one before it approves.
   */
  requestId: string;
  /** `resolve("approved")`. */
  approve: () => void;
  /**
   * `resolve("denied")` for `requestId`, only while it is still the oldest
   * pending request the chat view has drawn; otherwise nothing (Astra's
   * decision of 2026-12-01: a deny is bound to the request the keypress
   * found).
   */
  deny: (requestId: string) => void;
}

interface ConfirmationState {
  pending: PendingToolConfirmation | null;
  setPending: (pending: PendingToolConfirmation | null) => void;
}

export const useConfirmationStore = create<ConfirmationState>((set) => ({
  pending: null,
  setPending: (pending) => set({ pending }),
}));

/**
 * Publish the lane's pending confirmation for as long as the caller is mounted.
 *
 * The effect depends on the individual fields rather than the object, so an
 * inline literal does not republish on every render of the chat view.
 */
export function usePublishConfirmation(
  pending: PendingToolConfirmation | null,
): void {
  const toolName = pending?.toolName ?? null;
  const hidden = pending?.hidden ?? 0;
  const count = pending?.count ?? 1;
  const runId = pending?.runId ?? null;
  const requestId = pending?.requestId ?? null;
  const approve = pending?.approve;
  const deny = pending?.deny;

  useEffect(() => {
    const setPending = useConfirmationStore.getState().setPending;
    if (
      toolName === null ||
      requestId === null ||
      approve === undefined ||
      deny === undefined
    ) {
      setPending(null);
      return;
    }
    setPending({ toolName, hidden, count, runId, requestId, approve, deny });
    return () => setPending(null);
  }, [toolName, hidden, count, runId, requestId, approve, deny]);
}
