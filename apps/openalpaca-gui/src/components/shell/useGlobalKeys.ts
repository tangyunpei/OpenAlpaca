/**
 * Global keyboard bindings (DESIGN_SPEC §4.5).
 *
 * One `keydown` listener on `window`, exactly as the design does it:
 *
 *   ⌘K / Ctrl+K  always            preventDefault, **toggle** the palette
 *   Esc          palette open      close the palette
 *                else picker open  close the artifact picker
 *                else panel open   `panelArt = null; workOpen = true`
 *                else blocked      `resolve("denied")`
 *
 * Enter is not bound here: it belongs to whatever has the focus. A pending
 * approval is approved by Enter only on a focused Approve (N-GUI-3); the chat
 * view's approval box takes the focus for each new request, and Enter on the
 * box itself does nothing.
 *
 * The Escape ladder is strictly ordered — one if/else chain, not four
 * independent handlers — and lives in the UI store as `handleEscape()` so the
 * ordering is testable without a DOM. This hook only adds the last rung, which
 * needs a confirmation the store knows nothing about.
 *
 * `blocked` and `onDeny` come from the chat view, which owns the pending
 * confirmation; until that lands the last rung is simply inert.
 */

import { useEffect } from "react";

import { useUiStore } from "@/stores/ui";

export interface GlobalKeyOptions {
  /** True while a tool confirmation is pending in the chat lane. */
  blocked?: boolean;
  /** `resolve("denied")`. */
  onDeny?: () => void;
}

export function useGlobalKeys({
  blocked = false,
  onDeny,
}: GlobalKeyOptions = {}): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        useUiStore.getState().togglePalette();
        return;
      }

      if (event.key === "Escape") {
        const outcome = useUiStore.getState().handleEscape();
        if (outcome !== "none") {
          event.preventDefault();
          return;
        }
        if (blocked && onDeny !== undefined) {
          event.preventDefault();
          onDeny();
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [blocked, onDeny]);
}
