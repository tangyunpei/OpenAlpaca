/**
 * Client-only UI state (DESIGN_SPEC §4.2, API_MAP §2.6).
 *
 * Nothing here belongs on the daemon. Server state lives in TanStack Query;
 * this store holds view selection, density, pane geometry, the overlays, and
 * the single-slot toast.
 *
 * Two things are persisted:
 *   `oa-pane-widths` — the three resizable columns (§4.6), per-machine by design,
 *                      loaded at first paint
 *   `oa-pins:<root>` — the artifact-pin **cache**, per served store (N-GUI-1;
 *                      `stores/store-scope`). The pin itself lives on the
 *                      daemon (`PUT /v1/artifacts/{id}/pin`); this mirror only
 *                      makes the star instant and survives a reload, and every
 *                      server answer overwrites it (`setPin` / `syncPins`). It
 *                      is read once the daemon has said which store it serves
 *                      (`restorePinsFor`): pins set or taken off before that
 *                      are kept in memory and merged into the stored ones, and
 *                      dropped if the daemon is replaced meanwhile. The bare
 *                      `oa-pins` an earlier build wrote is never read.
 */

import { create } from "zustand";

import type { NoteScope, NoteStatus } from "@/lib/api/memories";

import {
  clampPaneWidth,
  loadPaneWidths,
  PANE_DEFAULTS,
  savePaneWidths,
  type PaneKey,
  type PaneWidths,
} from "./pane-widths";
import { scopedKey, useStoreScope } from "./store-scope";

/**
 * The five top-level views. `memory` is the fifth (memory redesign G30, owner
 * decision): after Library, before Settings.
 */
export type View = "chat" | "work" | "library" | "memory" | "settings";
export type ArtifactTab = "preview" | "diff" | "history";
/** The Memory detail's tabs: the note rendered, its raw Markdown, and history. */
export type MemoryTab = "note" | "raw" | "diff" | "history";
export type ComposerMode = "steer" | "queue";

/** Toast auto-dismiss, straight from the design. */
export const TOAST_DURATION_MS = 2600;

/** The base name of the key the pin cache is kept under, per served store. */
export const PINS_STORAGE_KEY = "oa-pins";

/** The pin cache kept under the served store `root`'s key. */
function loadPins(root: string): Record<string, boolean> {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem(scopedKey(PINS_STORAGE_KEY, root));
    if (raw === null) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const pins: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (typeof value === "boolean") pins[key] = value;
    }
    return pins;
  } catch {
    return {};
  }
}

/**
 * Keep the pin cache under the served store's key — under `root`, or the
 * known store's; nothing while the store is not yet known.
 */
function savePins(
  pins: Record<string, boolean>,
  root: string | null = useStoreScope.getState().root,
): void {
  try {
    if (root === null || typeof localStorage === "undefined") return;
    localStorage.setItem(
      scopedKey(PINS_STORAGE_KEY, root),
      JSON.stringify(pins),
    );
  } catch {
    // Non-fatal: pins are a convenience.
  }
}

/** Whichever escape-ladder rung consumed the key, or `"none"` (§4.5). */
export type EscapeOutcome = "palette" | "picker" | "panel" | "none";

export interface UiState {
  // Navigation
  view: View;
  /** Selected run in the Work view. */
  selectedRunId: string | null;
  /** Selected artifact in the Library view. */
  openArtifactId: string | null;
  libraryTab: ArtifactTab;
  libraryKind: string;
  /**
   * The Library's side (storage design §13, ST-12): `false` lists by-products
   * — drafts, hand-offs, uploads, a file saved with no project — the default;
   * `true` lists the files agents wrote into a project, which are the
   * project's own files and have no versions.
   */
  libraryResults: boolean;
  settingsSectionId: string;
  /** Selected note in the Memory view. */
  openMemoryId: string | null;
  memoryTab: MemoryTab;
  /**
   * Which partition the Memory list shows. `project` is a *wish*: the view
   * honours it only while the window's project resolves to a root, and shows
   * the global partition otherwise.
   */
  memoryScope: NoteScope;
  memoryStatus: NoteStatus;

  // Chat aside — `workOpen` and `panelArtifactId` are mutually exclusive modes
  workOpen: boolean;
  panelArtifactId: string | null;
  panelTab: ArtifactTab;
  pickerOpen: boolean;

  /**
   * The chat view's conversation column. Its own state, not the aside's: it
   * sits on the other side of the transcript and collapsing one must never
   * take the other with it.
   */
  sessionsOpen: boolean;

  // Composer
  /**
   * `null` until the daemon's default model is known — never a hardcoded id —
   * and back to `null` when the daemon can route nothing at all (G9), because
   * a send that carries no `model` is answered by the daemon's own ladder,
   * while one naming a dead id is refused.
   */
  model: string | null;
  modelPickerOpen: boolean;
  steerTargetRunId: string | null;
  composerMode: ComposerMode;

  // Chrome
  dense: boolean;
  paletteOpen: boolean;
  toast: string | null;

  paneWidths: PaneWidths;
  pins: Record<string, boolean>;

  // ── actions ───────────────────────────────────────────────────────────────
  setView: (view: View) => void;
  focusRun: (runId: string) => void;
  /**
   * Into the Library on this row, on Preview. `inProject`, when the caller
   * knows the row's side, shows that side's list too (storage design §13);
   * absent, the side stays as the reader left it.
   */
  openArtifact: (artifactId: string, inProject?: boolean) => void;
  setLibraryTab: (tab: ArtifactTab) => void;
  setLibraryKind: (kind: string) => void;
  setLibraryResults: (results: boolean) => void;
  setSettingsSection: (sectionId: string) => void;
  /** From anywhere — a chat turn's "notes used", a link — onto its Note tab. */
  openMemory: (noteId: string) => void;
  /** The selected note went away (forgotten, undone). */
  clearMemory: () => void;
  setMemoryTab: (tab: MemoryTab) => void;
  setMemoryScope: (scope: NoteScope) => void;
  setMemoryStatus: (status: NoteStatus) => void;

  openWorkPane: () => void;
  closeWorkPane: () => void;
  openSessions: () => void;
  closeSessions: () => void;
  /** File row in a run card → open the aside's file panel. */
  openSidePanel: (artifactId: string) => void;
  /** `‹ Work` — back to the Work pane. */
  backToWork: () => void;
  /** `›` — collapse the aside entirely. */
  closePanel: () => void;
  setPanelTab: (tab: ArtifactTab) => void;
  togglePicker: () => void;
  closePicker: () => void;
  pickPanelArtifact: (artifactId: string) => void;
  /**
   * Carries the current tab across into the Library view. `inProject` is the
   * panel row's side: a project file has Preview alone, so it lands there.
   */
  openInLibrary: (inProject?: boolean) => void;

  setModel: (model: string | null) => void;
  toggleModelPicker: () => void;
  closeModelPicker: () => void;
  setSteerTarget: (runId: string | null, mode?: ComposerMode) => void;
  clearSteerTarget: () => void;

  toggleDense: () => void;
  setPaletteOpen: (open: boolean) => void;
  togglePalette: () => void;
  showToast: (text: string) => void;
  clearToast: () => void;

  setPaneWidth: (key: PaneKey, width: number) => void;
  resetPaneWidth: (key: PaneKey) => void;
  persistPaneWidths: () => void;

  /** Optimistic write; the daemon's answer to `PUT …/pin` overwrites it. */
  setPin: (artifactId: string, pinned: boolean) => void;
  /** Overwrite the cache from a server page — the row's `pinned` is the truth. */
  syncPins: (entries: Record<string, boolean>) => void;
  isPinned: (artifactId: string) => boolean;
  /**
   * The served store `root` is known: its stored pins, with every pin set or
   * taken off since the start merged over them, saved under its key.
   */
  restorePinsFor: (root: string) => void;
  /** The daemon was replaced while the store was unknown: drop those pins. */
  discardInterimPins: () => void;

  /** The strictly-ordered Escape ladder. `"none"` ⇒ the caller should deny. */
  handleEscape: () => EscapeOutcome;
}

/**
 * Module-scoped so a new toast cancels the previous timer rather than letting
 * two timers race to clear one slot.
 */
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useUiStore = create<UiState>((set, get) => ({
  view: "chat",
  selectedRunId: null,
  openArtifactId: null,
  libraryTab: "preview",
  libraryKind: "All",
  libraryResults: false,
  settingsSectionId: "connection",
  openMemoryId: null,
  memoryTab: "note",
  memoryScope: "global",
  memoryStatus: "active",

  workOpen: true,
  panelArtifactId: null,
  panelTab: "preview",
  pickerOpen: false,
  sessionsOpen: true,

  model: null,
  modelPickerOpen: false,
  steerTargetRunId: null,
  composerMode: "steer",

  dense: false,
  paletteOpen: false,
  toast: null,

  paneWidths: loadPaneWidths(),
  // The served store's, read by `restorePinsFor`; until then only what this
  // window set (in memory).
  pins: {},

  setView: (view) => set({ view }),
  focusRun: (runId) => set({ view: "work", selectedRunId: runId }),
  openArtifact: (artifactId, inProject) =>
    set({
      view: "library",
      openArtifactId: artifactId,
      libraryTab: "preview",
      ...(inProject === undefined ? {} : { libraryResults: inProject }),
    }),
  setLibraryTab: (libraryTab) => set({ libraryTab }),
  setLibraryKind: (libraryKind) => set({ libraryKind }),
  setLibraryResults: (libraryResults) => set({ libraryResults }),
  setSettingsSection: (settingsSectionId) => set({ settingsSectionId }),
  openMemory: (noteId) =>
    set({ view: "memory", openMemoryId: noteId, memoryTab: "note" }),
  clearMemory: () => set({ openMemoryId: null }),
  setMemoryTab: (memoryTab) => set({ memoryTab }),
  setMemoryScope: (memoryScope) => set({ memoryScope }),
  setMemoryStatus: (memoryStatus) => set({ memoryStatus }),

  openWorkPane: () => set({ workOpen: true, panelArtifactId: null }),
  closeWorkPane: () => set({ workOpen: false }),
  openSessions: () => set({ sessionsOpen: true }),
  closeSessions: () => set({ sessionsOpen: false }),
  openSidePanel: (artifactId) =>
    set({
      view: "chat",
      panelArtifactId: artifactId,
      panelTab: "preview",
      pickerOpen: false,
    }),
  backToWork: () =>
    set({ panelArtifactId: null, workOpen: true, pickerOpen: false }),
  closePanel: () =>
    set({ panelArtifactId: null, workOpen: false, pickerOpen: false }),
  setPanelTab: (panelTab) => set({ panelTab }),
  togglePicker: () => set((s) => ({ pickerOpen: !s.pickerOpen })),
  closePicker: () => set({ pickerOpen: false }),
  pickPanelArtifact: (artifactId) =>
    set({
      panelArtifactId: artifactId,
      panelTab: "preview",
      pickerOpen: false,
    }),
  openInLibrary: (inProject) =>
    set((s) => ({
      view: "library",
      openArtifactId: s.panelArtifactId ?? s.openArtifactId,
      // A project file has no Diff or History (R37): it opens on Preview.
      libraryTab: inProject === true ? "preview" : s.panelTab,
      panelArtifactId: null,
      pickerOpen: false,
      ...(inProject === undefined ? {} : { libraryResults: inProject }),
    })),

  setModel: (model) => set({ model, modelPickerOpen: false }),
  toggleModelPicker: () =>
    set((s) => ({ modelPickerOpen: !s.modelPickerOpen })),
  closeModelPicker: () => set({ modelPickerOpen: false }),
  setSteerTarget: (runId, mode = "steer") =>
    set({ view: "chat", steerTargetRunId: runId, composerMode: mode }),
  clearSteerTarget: () => set({ steerTargetRunId: null }),

  toggleDense: () => set((s) => ({ dense: !s.dense })),
  setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
  togglePalette: () => set((s) => ({ paletteOpen: !s.paletteOpen })),

  showToast: (text) => {
    if (toastTimer !== null) clearTimeout(toastTimer);
    set({ toast: text });
    toastTimer = setTimeout(() => {
      toastTimer = null;
      set({ toast: null });
    }, TOAST_DURATION_MS);
  },
  clearToast: () => {
    if (toastTimer !== null) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ toast: null });
  },

  setPaneWidth: (key, width) =>
    set((s) => ({
      paneWidths: { ...s.paneWidths, [key]: clampPaneWidth(key, width) },
    })),
  resetPaneWidth: (key) => {
    set((s) => ({
      paneWidths: { ...s.paneWidths, [key]: PANE_DEFAULTS[key] },
    }));
    savePaneWidths(get().paneWidths);
  },
  persistPaneWidths: () => savePaneWidths(get().paneWidths),

  setPin: (artifactId, pinned) => {
    if (get().pins[artifactId] === pinned) return;
    const pins = { ...get().pins, [artifactId]: pinned };
    set({ pins });
    savePins(pins);
  },
  syncPins: (entries) => {
    const current = get().pins;
    const changed = Object.entries(entries).filter(
      ([id, pinned]) => current[id] !== pinned,
    );
    // A no-op sync must keep the same object: `pins` is read by every row, and
    // a fresh identity on each refetch would re-render the whole list.
    if (changed.length === 0) return;
    const pins = { ...current, ...Object.fromEntries(changed) };
    set({ pins });
    savePins(pins);
  },
  isPinned: (artifactId) => get().pins[artifactId] === true,
  restorePinsFor: (root) => {
    // A removal is kept as `false`, so the overlay is the merge: the stored
    // pins plus the additions minus the removals made meanwhile.
    const pins = { ...loadPins(root), ...get().pins };
    set({ pins });
    savePins(pins, root);
  },
  discardInterimPins: () => set({ pins: {} }),

  handleEscape: () => {
    const state = get();
    if (state.paletteOpen) {
      set({ paletteOpen: false });
      return "palette";
    }
    if (state.pickerOpen) {
      set({ pickerOpen: false });
      return "picker";
    }
    if (state.panelArtifactId !== null) {
      set({ panelArtifactId: null, workOpen: true });
      return "panel";
    }
    return "none";
  },
}));

// ── Derived selectors (DESIGN_SPEC §4.2) ────────────────────────────────────

export const selectShowAside = (s: UiState): boolean =>
  s.workOpen || s.panelArtifactId !== null;
export const selectWorkMode = (s: UiState): boolean =>
  s.panelArtifactId === null;
export const selectPanelOn = (s: UiState): boolean =>
  s.panelArtifactId !== null;
/** The only condition that shows the header's "N running" pill. */
export const selectWorkClosed = (s: UiState): boolean =>
  !s.workOpen && s.panelArtifactId === null;
/** Transcript column width and message gap both key off density. */
export const selectTranscriptMaxWidth = (s: UiState): number =>
  s.dense ? 780 : 720;
export const selectMessageGap = (s: UiState): number => (s.dense ? 20 : 30);

export type { PaneKey, PaneWidths };
