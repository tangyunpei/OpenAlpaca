/**
 * Which store the daemon serves, as this window knows it (N-GUI-1).
 *
 * The selected project and the artifact-pin cache are kept per served store,
 * under keys named by the store's root (`oa-project:<root>`,
 * `oa-pins:<root>`); the pane widths stay one set per machine
 * (`stores/pane-widths`). The root is `GET /v1/status`'s `home_root`, read by
 * `hooks/useServedStore` once a status answer of the window's own connection
 * is in, and handed here verified and with its trailing separators trimmed:
 * this module never normalises, so it imports no other store.
 *
 * The phase starts `pending` — Send waits (`Composer`'s `held`) — and ends
 * `restored` with the root, or `failed` with the read's message, Send then
 * free; a failed read stays armed and restores when the daemon answers. Once
 * `restored` nothing changes it again: a later daemon restart re-asks
 * nothing. A daemon replaced while the store is still unknown leaves the
 * phase as it is (the restore's query key moves with the connection).
 */

import { create } from "zustand";

import { subscribeInstanceChange } from "@/lib/connection";

export type StorePhase = "pending" | "restored" | "failed";

export interface StoreScopeState {
  /** The served store's root; non-null only while `restored`. */
  root: string | null;
  phase: StorePhase;
  /** Why the read failed, while `failed`; `null` otherwise. */
  message: string | null;
  /**
   * Take `root` as the served store's, while it is not yet known. Returns
   * whether it applied: `false` once `restored`, which changes nothing.
   */
  restore: (root: string) => boolean;
  /** The read failed (a later failure replaces the message); nothing once `restored`. */
  fail: (message: string) => void;
}

export const useStoreScope = create<StoreScopeState>((set, get) => ({
  root: null,
  phase: "pending",
  message: null,
  restore: (root) => {
    if (get().phase === "restored") return false;
    set({ root, phase: "restored", message: null });
    return true;
  },
  fail: (message) => {
    if (get().phase === "restored") return;
    set({ phase: "failed", message });
  },
}));

/** The key a value kept per served store is saved under: `<base>:<root>`. */
export function scopedKey(base: string, root: string): string {
  return `${base}:${root}`;
}

/** Whether the daemon was replaced while the store was still unknown. */
export interface ReplacementWatch {
  readonly replaced: boolean;
  stop: () => void;
}

/**
 * Taken at a press made while the store is unknown and read at its answer:
 * `replaced` turns `true` at a daemon replacement that comes while the store
 * is still unknown, so an answer of the replaced daemon changes nothing of
 * the new one's store. `null` once `restored` — nothing is watched then. A
 * first bootstrap is no replacement and trips nothing.
 */
export function watchReplacement(): ReplacementWatch | null {
  if (useStoreScope.getState().phase === "restored") return null;
  let replaced = false;
  let unsubscribe: (() => void) | null = null;
  const stop = () => {
    unsubscribe?.();
    unsubscribe = null;
  };
  unsubscribe = subscribeInstanceChange(() => {
    // Read when it fires: a replacement after the restore trips nothing.
    if (useStoreScope.getState().phase !== "restored") replaced = true;
    stop();
  });
  return {
    get replaced() {
      return replaced;
    },
    stop,
  };
}
