/**
 * The session sidebar's glue: the lane's conversations, the five write verbs,
 * and the selection the composer addresses.
 *
 * What it deliberately does **not** do:
 *   * **It never creates a session because the project changed (R48).** That
 *     is the daemon's, on the turn itself — `resolve_turn_session` archives
 *     the incumbent and opens a new conversation when a turn's project differs
 *     from the active session's binding. A client that also created one would
 *     produce two conversations for one switch. What this hook does instead is
 *     drop the resume pointer, so the next turn names no session and R48 can
 *     fire at all; the new row arrives through the `session_changed` frame
 *     (`query-client.ts` invalidates `sessions` and `chat` on it). The
 *     restore of the served store's project (N-GUI-1) is no such switch: a
 *     change the restore itself made keeps the pin. And when that project
 *     came back after a chat had started, it waits for a New chat or Start
 *     fresh, which carries it as the new conversation's `workspace_path`.
 *   * **It never guesses which conversation is live.** `selectedId === null`
 *     means "the lane's active session", and the daemon answers that on every
 *     read; the highlighted row is the one `GET /v1/chat/history` reports as
 *     its `session_id`, not a local memory of what was clicked.
 *   * **It never pins the conversation it creates.** A pin is a deliberate
 *     resume — a row the user clicked — and it lasts only while the daemon
 *     still calls that row active. "New chat" therefore pins nothing, and a
 *     conversation archived — or deleted — elsewhere releases the pin rather
 *     than sending the next turn at a conversation that is no longer live, or
 *     no longer there.
 *
 * Ordering is the controller's: the live conversation first, then the archived
 * ones by `updated_at`. The daemon already sorts `updated_at DESC, id DESC`,
 * so this is a stable partition of that order, not a re-sort.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useDaemonStatus } from "@/hooks/useConnection";
import { useServerEvent } from "@/hooks/useDaemonEvents";
import {
  useActivateSession,
  useArchiveSession,
  useCreateSession,
  useDeleteSession,
  useSessions,
  useUpdateSession,
} from "@/hooks/useSessions";
import { sessionErrorMessage } from "@/lib/api/sessions";
import type { Session } from "@/lib/api/types";
import { useProjectStore } from "@/stores/project";
import { useSessionSelection } from "@/stores/session";

/** One page of the sidebar; the daemon's own default is 50. */
const SESSION_PAGE = 100;

/** The lane the GUI talks on is `{local_user}:gui`, so the source is the filter. */
const GUI_SOURCE = "gui";

/** Constant identity: `useServerEvent` keys its subscription off the list. */
const SESSION_EVENTS = ["session_changed"] as const;

export interface SessionSidebarState {
  sessions: Session[];
  /** The resumed conversation, or the lane's active one when nothing is pinned. */
  selectedId: string | null;
  loading: boolean;
  error: Error | null;
  busyId: string | null;
  creating: boolean;
  actionError: string | null;
  /** Conversations fetched so far, and how many the query matches in all. */
  loaded: number;
  total: number;
  loadingMore: boolean;
  loadMore: () => void;
  /**
   * The **canonical** project root this window resolves to — `GET /v1/status`'s
   * `project_root` for the picker's path, never the picker's path itself
   * (R50). `null` while it is unknown, or when the window has no project.
   */
  windowProject: string | null;
  newChat: () => void;
  /**
   * "Start fresh" (design 11 §4 (b), owner decision CQ-5): "New chat" whose
   * conversation is never given the previous one's working state.
   */
  startFresh: () => void;
  select: (id: string) => void;
  rename: (id: string, title: string) => void;
  archive: (id: string) => void;
  remove: (id: string) => void;
}

/**
 * @param laneKey the lane this window is talking on, once a turn or a history
 *   read has reported one. `null` before that, and the list is then unfiltered
 *   by lane — the `gui` source is still applied server-side.
 * @param activeSessionId the conversation the daemon says the lane's next
 *   unpinned turn lands in (`GET /v1/chat/history`'s `session_id`). It is what
 *   the sidebar highlights when nothing is explicitly resumed.
 */
export function useSessionSidebar(
  laneKey: string | null,
  activeSessionId: string | null,
): SessionSidebarState {
  /**
   * How many pages have been asked for. The request is one widening `limit`
   * rather than an accumulating offset: the daemon orders by `updated_at DESC`
   * and writes move rows, so stitching independent offset pages together would
   * drop and duplicate conversations across the seam. One page of 100 is the
   * whole sidebar for almost everyone; a lane with more can reach the rest.
   */
  const [pages, setPages] = useState(1);
  const list = useSessions({ source: GUI_SOURCE, limit: SESSION_PAGE * pages });
  const create = useCreateSession();
  const activate = useActivateSession();
  const archiveMutation = useArchiveSession();
  const update = useUpdateSession();
  const remove = useDeleteSession();

  const projectPath = useProjectStore((s) => s.path);
  const selectedId = useSessionSelection((s) => s.selectedId);
  const selectedWorkspaceId = useSessionSelection((s) => s.selectedWorkspaceId);
  const select = useSessionSelection((s) => s.select);

  /**
   * R50: the R49 line compares two **canonical project roots**, so the window's
   * half has to be the daemon's answer, not the picker's raw text.
   *
   * `session.workspace_id` is what `MemoryScopeContext::for_request` resolved
   * — the nearest registered project root or git repository, with symlinks
   * canonicalized. `useProjectStore.path` may be a path an earlier build
   * stored as typed. Comparing the two announced an override for every window
   * pointed at a subdirectory of its own project (`/repo/apps/gui` vs `/repo`)
   * or at an uncanonicalized path (`/tmp/...` vs `/private/tmp/...`) — a claim
   * of a scope change in exactly the case where the daemon is provably not
   * making one. `GET /v1/status` answers the same question a turn asks, with
   * the same header, so its `project_root` is the value to compare.
   */
  const status = useDaemonStatus(projectPath);
  const windowProject = status.data?.project_root ?? null;

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadMore = useCallback(() => setPages((asked) => asked + 1), []);

  /**
   * R48 has to stay reachable. A pinned conversation makes every turn name it
   * (R49), which by construction means no project switch can ever be detected
   * — so changing the window's project releases the pin and the next turn goes
   * back to the lane's active session, where the daemon decides.
   *
   * Only a change the person made releases it. One the store's own restore
   * made (the saved project arriving once the daemon said which store it
   * serves, or dropped at a replacement — the project store's `appChange`,
   * N-GUI-1) keeps a conversation picked meanwhile, as at any start, where the
   * project is there before the pick.
   */
  const lastProject = useRef(projectPath);
  useEffect(() => {
    if (lastProject.current === projectPath) return;
    lastProject.current = projectPath;
    const appChange = useProjectStore.getState().appChange;
    if (appChange !== null && appChange.path === projectPath) return;
    select(null);
  }, [projectPath, select]);

  /**
   * A pin lasts exactly as long as the daemon still calls that conversation
   * the lane's active one.
   *
   * The lane holds one active conversation, and plenty of things step it down
   * without this window doing anything: another window's "New chat", a CLI
   * `--resume`, the follow-up autostart's `claim_next`. Left pinned, the next
   * turn names an archived session and comes back `409 SESSION_ARCHIVED` for a
   * user who did nothing but type. Released, the pointer falls back to the
   * lane's active session — which is what the daemon would have chosen anyway.
   *
   * Only a row the refreshed list actually shows as non-active releases the
   * pin: a row that is merely *absent* (a later page, a filter) is unknown,
   * not archived. And neither a write in flight nor a fetch in flight can
   * release it, because the list is then still the one from before the write.
   */
  useEffect(() => {
    if (selectedId === null || busyId !== null || list.isFetching) return;
    const pinned = (list.data?.sessions ?? []).find(
      (row) => row.id === selectedId,
    );
    if (pinned === undefined) return;
    if (pinned.status !== "active") {
      select(null);
      return;
    }
    // R6: the pin's project follows the row — a first turn binds it, a
    // re-point moves it — so an upload goes where the next turn runs.
    if (pinned.workspace_id !== selectedWorkspaceId) {
      select(pinned.id, pinned.workspace_id);
    }
  }, [
    selectedId,
    selectedWorkspaceId,
    busyId,
    list.data,
    list.isFetching,
    select,
  ]);

  /**
   * A **deleted** conversation is the one case the rule above cannot see.
   *
   * That rule releases the pin on a row the refreshed list shows as no longer
   * active, and deliberately leaves an *absent* row pinned — absent is "a later
   * page", not "gone". A delete from another window makes the row absent
   * forever, so the pin outlives the conversation and every send answers
   * `404 SESSION_NOT_FOUND` for a user who did nothing but type. The frame is
   * the only thing that can tell the two apart: `session_changed` with
   * `status: "deleted"` (`routes/sessions.rs`) is the row going away, not a
   * state it entered. Released, the pointer falls back to the lane's active
   * session, which is where an unpinned turn was always going.
   */
  useServerEvent(SESSION_EVENTS, (event) => {
    if (event.type !== "session_changed" || event.status !== "deleted") return;
    if (event.session_id !== selectedId) return;
    select(null);
  });

  const sessions = useMemo(() => {
    const rows = (list.data?.sessions ?? []).filter(
      (row) => laneKey === null || row.lane_key === laneKey,
    );
    // A stable partition of the daemon's own `updated_at DESC` ordering.
    return [
      ...rows.filter((row) => row.status === "active"),
      ...rows.filter((row) => row.status !== "active"),
    ];
  }, [list.data, laneKey]);

  /** Run one write, holding the row busy and turning any refusal into a sentence. */
  const runVerb = useCallback(
    (id: string, verb: () => Promise<unknown>, after?: () => void) => {
      if (busyId !== null) return;
      setBusyId(id);
      setActionError(null);
      void verb()
        .then(() => after?.())
        .catch((error: unknown) => setActionError(sessionErrorMessage(error)))
        .finally(() => setBusyId(null));
    },
    [busyId],
  );

  /**
   * "New chat" creates and pins **nothing**.
   *
   * `POST /v1/sessions` archives the incumbent and makes the new row the
   * lane's active conversation, so an unpinned turn already lands in it —
   * `GET /v1/chat/history` echoes it back as `session_id` and
   * `selectedId ?? activeSessionId` highlights it. Pinning it would cost both
   * halves of the design: every later turn would name a session, so R48 could
   * never fire again, and an archive from another client would strand the
   * window on a `409`.
   */
  const openChat = useCallback(
    (inherit: boolean) => {
      if (create.isPending) return;
      setActionError(null);
      // N-GUI-1: a New chat before the window knows its store is a start;
      // after a late restore held the store's project aside, this new
      // conversation is the one that carries it, and the window then takes
      // it — once the create succeeds.
      const { noteChatStarted, withdrawStart, adoptDeferred, deferred } =
        useProjectStore.getState();
      const ticket = noteChatStarted();
      const workspacePath =
        deferred !== null ? (deferred.project?.path ?? null) : projectPath;
      void create
        .mutateAsync({
          ...(workspacePath === null ? {} : { workspacePath }),
          ...(inherit ? {} : { inherit: false }),
        })
        .then(() => adoptDeferred(deferred))
        .catch((error: unknown) => {
          withdrawStart(ticket);
          setActionError(sessionErrorMessage(error));
        });
    },
    [create, projectPath],
  );
  const newChat = useCallback(() => openChat(true), [openChat]);
  const startFresh = useCallback(() => openChat(false), [openChat]);

  const onSelect = useCallback(
    (id: string) => {
      const row = sessions.find((session) => session.id === id);
      if (row === undefined) return;
      // Already the lane's live conversation: pin it, but do not write. An
      // `activate` here would still archive-and-reopen the same row and
      // announce a transition that did not happen.
      if (row.status === "active") {
        setActionError(null);
        select(id, row.workspace_id);
        return;
      }
      runVerb(
        id,
        () => activate.mutateAsync(id),
        () => select(id, row.workspace_id),
      );
    },
    [sessions, select, runVerb, activate],
  );

  const rename = useCallback(
    (id: string, title: string) => {
      runVerb(id, () => update.mutateAsync({ id, title }));
    },
    [runVerb, update],
  );

  const archive = useCallback(
    (id: string) => {
      runVerb(
        id,
        () => archiveMutation.mutateAsync(id),
        () => {
          // The lane has no active session afterwards; the next turn opens one.
          if (selectedId === id) select(null);
        },
      );
    },
    [runVerb, archiveMutation, selectedId, select],
  );

  const deleteSession = useCallback(
    (id: string) => {
      runVerb(
        id,
        () => remove.mutateAsync(id),
        () => {
          if (selectedId === id) select(null);
        },
      );
    },
    [runVerb, remove, selectedId, select],
  );

  return {
    sessions,
    selectedId: selectedId ?? activeSessionId,
    loading: list.isPending,
    error: list.error,
    busyId,
    creating: create.isPending,
    actionError,
    // Both figures are the *query's*: `total` counts every `gui`-source
    // conversation the daemon holds, before this window's client-side lane
    // filter. Comparing them says whether more can be fetched, which is the
    // question the control answers.
    loaded: list.data?.sessions.length ?? 0,
    total: list.data?.total ?? 0,
    loadingMore: list.isPlaceholderData,
    loadMore,
    windowProject,
    newChat,
    startFresh,
    select: onSelect,
    rename,
    archive,
    remove: deleteSession,
  };
}
