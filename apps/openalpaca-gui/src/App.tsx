/**
 * The application root (DESIGN_SPEC §2, §4.5).
 *
 * Structure, top to bottom:
 *   `QueryProvider`  — the TanStack Query cache **and** the daemon event
 *                      socket; every view below reads server state through it,
 *                      and every live event invalidates through it.
 *   `AppShell`       — the fluid frame (§2), `position:relative` so the
 *                      overlays can be absolute siblings of the panes.
 *   `NavRail`        — always mounted, never swapped (§2.1).
 *   one of five views— lazily loaded, keyed on the UI store's `view`.
 *   overlay slots    — the command palette (z-50) and the toast (z-60).
 *
 * This root owns **all** of the global keyboard surface (§4.5) and owns it
 * exactly once:
 *
 *   `useGlobalKeys`      ⌘K and the ordered Escape ladder, with the ladder's
 *                        last rung (deny, bound to the request pending at
 *                        the keypress) supplied by the chat lane's published
 *                        confirmation. No window binding answers Enter: it
 *                        approves only from a focused Approve.
 *   `useCommandShortcuts` the palette's own shortcuts — ⌘N, ⌘⇧S, ⌘1–4, ⌘⇧D,
 *                        ⌘, — bound off the same catalogue the palette draws.
 *
 * It also keeps the window on its project when that project is re-pointed
 * from somewhere else (`useProjectFollow`, R22): every view's turns and reads
 * send the window's root, so the follow cannot live in any one view. For the
 * same reason it learns which store the daemon serves and restores that
 * store's project and pins (`useServedStore`, N-GUI-1): until then Send
 * waits.
 *
 * The confirmation itself lives in the chat session, behind a lazy boundary, so
 * it reaches the rail, the palette and the key ladder through the one-slot
 * registry in `stores/confirmation` rather than through four levels of props.
 */

import { lazy, Suspense } from "react";

import {
  CommandPalette,
  ToastHost,
  useCommandCatalog,
  useCommandShortcuts,
} from "@/components/overlays";
import {
  AppShell,
  NavRail,
  useGlobalKeys,
  ViewBoundary,
} from "@/components/shell";
import { useProjectFollow } from "@/hooks/useProjectFollow";
import { useServedStore } from "@/hooks/useServedStore";
import { QueryProvider } from "@/lib/query-provider";
import { useConfirmationStore } from "@/stores/confirmation";
import { useUiStore, type View } from "@/stores/ui";

const ChatView = lazy(() => import("@/views/ChatView"));
const WorkView = lazy(() => import("@/views/WorkView"));
const LibraryView = lazy(() => import("@/views/LibraryView"));
const MemoryView = lazy(() => import("@/views/MemoryView"));
const SettingsView = lazy(() => import("@/views/SettingsView"));

function renderView(view: View, blockedRunId: string | null) {
  switch (view) {
    case "chat":
      return <ChatView />;
    case "work":
      return <WorkView blockedRunId={blockedRunId} />;
    case "library":
      return <LibraryView />;
    case "memory":
      return <MemoryView />;
    case "settings":
      return <SettingsView />;
  }
}

/** The frame below the providers — rendered directly by tests. */
export function AppFrame() {
  const view = useUiStore((s) => s.view);
  const pending = useConfirmationStore((s) => s.pending);

  useGlobalKeys({
    blocked: pending !== null,
    requestId: pending?.requestId ?? null,
    onDeny: pending?.deny,
  });
  useCommandShortcuts(useCommandCatalog());
  useServedStore();
  useProjectFollow();

  return (
    <AppShell view={view}>
      <NavRail blockedRunId={pending?.runId ?? null} />

      <ViewBoundary resetKey={view}>
        <Suspense fallback={<div className="min-w-0 flex-1 bg-main" />}>
          {renderView(view, pending?.runId ?? null)}
        </Suspense>
      </ViewBoundary>

      <CommandPalette />
      <ToastHost />
    </AppShell>
  );
}

export default function App() {
  return (
    <QueryProvider>
      <AppFrame />
    </QueryProvider>
  );
}
