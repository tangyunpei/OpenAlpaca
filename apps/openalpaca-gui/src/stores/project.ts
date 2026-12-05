/**
 * The chosen project — the workspace a chat turn belongs to (plan §4.7 item
 * 2; storage design §3, §9).
 *
 * The daemon reads `x-workspace-path` on `POST /v1/chat` and resolves it to a
 * project: a registered root, or the git repository it is in. That root is
 * what a run records as its `workspace_id`, and the files it produces are
 * kept under the project's folder in `<home>/projects/`, never in the
 * project folder itself.
 *
 * The value is the root `POST /v1/workspaces` answered when the owner pressed
 * `Use` in Settings → Connection, or the root a re-point moved the project
 * to, kept in `localStorage` per served store (`oa-project:<root>`, N-GUI-1;
 * `stores/store-scope`) like the artifact pins — with that project's id
 * (R22). It is read once the daemon has said which store it serves
 * (`hooks/useServedStore`): until then the window holds no project. A
 * project chosen or cleared before that is kept in memory and wins; a chat
 * started before it keeps the project it started with, and the stored one
 * waits, deferred, for the next New chat. The root is what a turn
 * sends; the id is what survives a move (ST-13), so when the root stops
 * resolving because the project was re-pointed from somewhere else — the
 * CLI's `store rebase`, another window — the window can find where it went
 * (`hooks/useProjectFollow`). A value an earlier build wrote is the root, or
 * the text that was typed, alone: it is sent as it is, the daemon resolves
 * it like any path, and it has no id to follow. It is never guessed: an
 * empty value means "no project", and the GUI then sends no header, which is
 * the honest signal for "this turn belongs to no project". The projects the
 * daemon knows are `GET /v1/workspaces`; this store is only which one this
 * window uses.
 */

import { create } from "zustand";

import { scopedKey, useStoreScope } from "./store-scope";

/** The base name of the key the project is kept under, per served store. */
export const PROJECT_STORAGE_KEY = "oa-project";

/** What a relative path is refused with, wherever a project folder is typed. */
export const RELATIVE_PATH_COPY =
  "An absolute path, please — a relative one is never a project: the daemon refuses it.";

/**
 * Whether a path is one the daemon can resolve.
 *
 * A relative path is never a project: the daemon refuses one on `Use` and on a
 * re-point (`400 INVALID_PATH`) and resolves a turn's relative
 * `x-workspace-path` to no project, because read against the *daemon's*
 * current directory rather than the GUI's it would name another folder — the
 * bug ruling R22 fixed. Only an absolute path names the same directory to both
 * sides, so a relative one is refused here rather than sent. POSIX (`/…`) and
 * Windows (`C:\…`, `C:/…`, `\\server\share`) shapes both count; the daemon
 * does the real existence check.
 */
export function isAbsolutePath(path: string): boolean {
  if (path.startsWith("/") || path.startsWith("\\\\")) return true;
  return /^[A-Za-z]:[\\/]/.test(path);
}

/**
 * Normalise a candidate to what the store holds: an absolute path, or `null`.
 *
 * Trailing separators are trimmed so `/repo` and `/repo/` are one project
 * rather than two spellings of it — the daemon canonicalises anyway, but the
 * value the user sees back should match what they typed once.
 */
export function normalizeProjectPath(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (!isAbsolutePath(trimmed)) return null;
  // Keep a bare root (`/`, `C:\`) intact; trim separators elsewhere.
  const stripped = trimmed.replace(/[\\/]+$/, "");
  return stripped === "" ? trimmed : stripped;
}

/** What the store holds: the root a turn sends, and its project's id. */
export interface HeldProject {
  path: string | null;
  /** `null` when the project is not known — no path, or an earlier build's value. */
  id: string | null;
}

/**
 * Read a stored `oa-project`: `{"root", "id"}` as JSON, or — written by an
 * earlier build, which kept no id — the root alone. Anything else is no
 * project.
 */
export function parseStoredProject(raw: string | null): HeldProject {
  if (raw === null) return { path: null, id: null };
  let value: unknown = raw;
  try {
    value = JSON.parse(raw);
  } catch {
    // Not JSON: an earlier build's root, read below as that root.
  }
  if (typeof value === "string") {
    return { path: normalizeProjectPath(value), id: null };
  }
  if (typeof value !== "object" || value === null) {
    return { path: null, id: null };
  }
  const { root, id } = value as { root?: unknown; id?: unknown };
  const path = normalizeProjectPath(typeof root === "string" ? root : null);
  return {
    path,
    id: path !== null && typeof id === "string" && id !== "" ? id : null,
  };
}

/** The project kept under the served store `root`'s key. */
function loadProject(root: string): HeldProject {
  try {
    if (typeof localStorage === "undefined") return { path: null, id: null };
    return parseStoredProject(
      localStorage.getItem(scopedKey(PROJECT_STORAGE_KEY, root)),
    );
  } catch {
    return { path: null, id: null };
  }
}

/** Keep `{path, id}` under the served store `root`'s key; no path removes it. */
function saveProject(root: string, { path, id }: HeldProject): void {
  try {
    if (typeof localStorage === "undefined") return;
    const key = scopedKey(PROJECT_STORAGE_KEY, root);
    if (path === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ root: path, id }));
  } catch {
    // Non-fatal: the choice simply does not survive a restart.
  }
}

/** The served store's root, or `null` while it is not yet known. */
function servedRoot(): string | null {
  return useStoreScope.getState().root;
}

/**
 * A project the person chose or cleared while the store was not yet known:
 * it wins over the stored one when the store answers ("Explicit interim
 * project select OR clear wins"). `null` for none.
 */
export type InterimChoice = "selected" | "cleared" | null;

/** A project a restored window holds aside for the next new chat. */
export interface DeferredProject {
  /** `null` is a real value: "no project" waits for the next new chat. */
  project: { path: string; id: string | null } | null;
}

export interface ProjectState {
  /** The chosen project root, or `null` when the owner chose none. */
  path: string | null;
  /**
   * The chosen project's id (ST-13), or `null` when it is not known — no
   * project, or a path an earlier build stored, or one set without an id.
   */
  id: string | null;
  /** In memory only; see {@link InterimChoice}. */
  choice: InterimChoice;
  /**
   * The start tickets of chats and sends begun while the store was not yet
   * known, each withdrawn when the daemon refused it: while one is held a
   * late restore keeps the window's project (the started chat's routing)
   * and holds the stored one aside.
   */
  starts: readonly number[];
  /** The next ticket {@link ProjectState.noteChatStarted} hands out. */
  nextTicket: number;
  /** The stored selection held aside for the next new chat, or `null`. */
  deferred: DeferredProject | null;
  /**
   * The path the store's own restore or discard put in the window (not the
   * person), or `null`: a change to it keeps a sidebar pick and text typed
   * in the Project field.
   */
  appChange: { path: string | null } | null;
  /**
   * Set (or clear) the project, with its id when the daemon answered one. A
   * value that is not an absolute path clears both — `setPath` and
   * `followProject` are the only writers, so an unusable path can never be
   * the one the composer sends. The person's choice: saved under the served
   * store once it is known, held in memory until then.
   */
  setPath: (path: string | null, id?: string | null) => void;
  /**
   * Follow the window's project to where it was re-pointed (R22): today's
   * `setPath` with nothing held aside; otherwise it moves the window's path
   * (and a choice made while the store was unknown) without saving a
   * project held only for a started chat over the store's own.
   */
  followProject: (root: string, id: string | null) => void;
  /** A chat or send is starting: a ticket while the store is unknown, else `null`. */
  noteChatStarted: () => number | null;
  /** The daemon refused the start `ticket`; `null` or an unknown one changes nothing. */
  withdrawStart: (ticket: number | null) => void;
  /** The served store `root` is known: its project, as the rules above say. */
  restoreFor: (root: string) => void;
  /** The daemon was replaced while the store was unknown: drop the choice. */
  discardInterim: () => void;
  /** A new chat was created: the deferred value read at its click becomes the window's. */
  adoptDeferred: (expected: DeferredProject | null) => void;
  /** A project re-pointed (to `next`) or deleted (`null`) here, if it is the deferred one. */
  followDeferred: (
    project: { root: string; id: string | null },
    next: { root: string; id: string | null } | null,
  ) => void;
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  // Nothing is read at module creation: the stored project is the served
  // store's, read by `restoreFor` once the daemon has said which store.
  path: null,
  id: null,
  choice: null,
  starts: [],
  nextTicket: 1,
  deferred: null,
  appChange: null,
  setPath: (path, id = null) => {
    const next = normalizeProjectPath(path);
    const held = { path: next, id: next === null ? null : id };
    const state = get();
    // A clear with nothing shown changes nothing, at every phase: Clear is
    // pressable with no project to empty the typed field, and must never
    // remove a stored project the person never saw.
    if (next === null && state.path === null) return;
    const root = servedRoot();
    if (root === null) {
      // The store is not yet known: in memory only, and recorded as the
      // person's choice. A clear records one only over a chosen project; a
      // project held for a started chat (kept through a replacement) is
      // cleared without one, so the store's own selection is not removed.
      set({
        ...held,
        appChange: null,
        choice:
          next !== null
            ? "selected"
            : state.choice === "selected"
              ? "cleared"
              : state.choice,
      });
      return;
    }
    if (next !== null) {
      set({ ...held, deferred: null, appChange: null });
      saveProject(root, held);
      return;
    }
    // A clear with a deferred value waiting clears what the window shows;
    // the store's own saved project waits on for the next new chat.
    set({ ...held, appChange: null });
    if (state.deferred === null) saveProject(root, held);
  },
  followProject: (root, id) => {
    const next = normalizeProjectPath(root);
    if (next === null) return;
    const state = get();
    if (servedRoot() !== null && state.deferred === null) {
      state.setPath(next, id);
      return;
    }
    // A deferred value waits, or the store is unknown: the window moves; a
    // choice made in the moment moves with it; nothing is written.
    set({ path: next, id, appChange: null });
  },
  noteChatStarted: () => {
    if (useStoreScope.getState().phase === "restored") return null;
    const ticket = get().nextTicket;
    set((state) => ({
      starts: [...state.starts, ticket],
      nextTicket: ticket + 1,
    }));
    return ticket;
  },
  withdrawStart: (ticket) => {
    if (ticket === null) return;
    const state = get();
    if (!state.starts.includes(ticket)) return;
    const starts = state.starts.filter((held) => held !== ticket);
    if (starts.length > 0 || state.deferred === null) {
      set({ starts });
      return;
    }
    // No chat started after all: the store's saved project is the window's.
    const project = state.deferred.project;
    set({
      starts,
      deferred: null,
      path: project?.path ?? null,
      id: project?.id ?? null,
      appChange: { path: project?.path ?? null },
    });
  },
  restoreFor: (root) => {
    const stored = loadProject(root);
    const state = get();
    if (state.choice === "selected") {
      set({ choice: null });
      saveProject(root, { path: state.path, id: state.id });
      return;
    }
    if (state.choice === "cleared") {
      set({ choice: null });
      saveProject(root, { path: null, id: null });
      return;
    }
    if (state.starts.length > 0 && stored.path !== state.path) {
      // A started chat keeps its routing; the stored selection is the
      // default for the next new chat only. Nothing is written.
      set({
        deferred: {
          project:
            stored.path === null ? null : { path: stored.path, id: stored.id },
        },
      });
      return;
    }
    set({
      path: stored.path,
      id: stored.id,
      ...(stored.path !== state.path
        ? { appChange: { path: stored.path } }
        : {}),
    });
  },
  discardInterim: () => {
    const state = get();
    if (state.starts.length > 0) {
      // A started chat keeps its project (in memory, saved nowhere).
      set({ choice: null });
      return;
    }
    set({
      choice: null,
      path: null,
      id: null,
      ...(state.path !== null ? { appChange: { path: null } } : {}),
    });
  },
  adoptDeferred: (expected) => {
    if (expected === null || get().deferred !== expected) return;
    set({
      path: expected.project?.path ?? null,
      id: expected.project?.id ?? null,
      deferred: null,
      appChange: null,
    });
  },
  followDeferred: (project, next) => {
    const waiting = get().deferred?.project ?? null;
    if (waiting === null) return;
    const same =
      waiting.path === project.root ||
      (waiting.id !== null && project.id !== null && waiting.id === project.id);
    if (!same) return;
    const root = servedRoot();
    const moved = next === null ? null : normalizeProjectPath(next.root);
    if (next === null || moved === null) {
      set({ deferred: { project: null } });
      if (root !== null) saveProject(root, { path: null, id: null });
      return;
    }
    const held = { path: moved, id: next.id };
    set({ deferred: { project: held } });
    if (root !== null) saveProject(root, held);
  },
}));

/**
 * The `workspacePath` half of a `sendChatMessage` call.
 *
 * Returns `{}` — not `{ workspacePath: undefined }` — when no project is
 * chosen, so the header is genuinely absent from the request rather than
 * present-and-empty.
 */
export function workspaceOption(path: string | null): {
  workspacePath?: string;
} {
  return path === null ? {} : { workspacePath: path };
}
