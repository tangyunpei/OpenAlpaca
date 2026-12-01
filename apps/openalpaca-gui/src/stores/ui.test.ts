import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PANE_DEFAULTS } from "./pane-widths";
import { scopedKey, useStoreScope } from "./store-scope";
import {
  PINS_STORAGE_KEY,
  selectShowAside,
  selectWorkClosed,
  TOAST_DURATION_MS,
  useUiStore,
  type UiState,
} from "./ui";

const initial: Partial<UiState> = {
  view: "chat",
  workOpen: true,
  sessionsOpen: true,
  panelArtifactId: null,
  pickerOpen: false,
  paletteOpen: false,
  toast: null,
  dense: false,
  libraryResults: false,
};

beforeEach(() => {
  localStorage.clear();
  useUiStore.setState({
    ...initial,
    paneWidths: { ...PANE_DEFAULTS },
    pins: {},
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("pane widths", () => {
  it("clamps on set and persists on demand", () => {
    const { setPaneWidth, persistPaneWidths } = useUiStore.getState();
    setPaneWidth("workW", 5000);
    expect(useUiStore.getState().paneWidths.workW).toBe(600);

    persistPaneWidths();
    expect(localStorage.getItem("oa-pane-widths")).toContain('"workW":600');
  });

  it("resets one pane to its default and persists immediately", () => {
    useUiStore.getState().setPaneWidth("libListW", 470);
    useUiStore.getState().resetPaneWidth("libListW");

    expect(useUiStore.getState().paneWidths.libListW).toBe(
      PANE_DEFAULTS.libListW,
    );
    expect(localStorage.getItem("oa-pane-widths")).toContain('"libListW":326');
  });
});

describe("the Memory view", () => {
  it("opens a note from anywhere on its Note tab", () => {
    useUiStore.setState({ memoryTab: "history" });
    useUiStore.getState().openMemory("55e811b6-3220-4758-a47b-034bd1023f38");
    const state = useUiStore.getState();
    expect(state.view).toBe("memory");
    expect(state.openMemoryId).toBe("55e811b6-3220-4758-a47b-034bd1023f38");
    expect(state.memoryTab).toBe("note");
  });

  it("drops the selection when a note goes away", () => {
    useUiStore.getState().openMemory("n-1");
    useUiStore.getState().clearMemory();
    expect(useUiStore.getState().openMemoryId).toBeNull();
    expect(useUiStore.getState().view).toBe("memory");
  });
});

describe("aside modes", () => {
  it("makes the work pane and the file panel mutually exclusive", () => {
    useUiStore.getState().openSidePanel("findings");
    expect(useUiStore.getState().panelArtifactId).toBe("findings");

    useUiStore.getState().openWorkPane();
    expect(useUiStore.getState().panelArtifactId).toBeNull();
    expect(useUiStore.getState().workOpen).toBe(true);
  });

  it("shows the header pill only when the aside is fully collapsed", () => {
    useUiStore.getState().openSidePanel("findings");
    useUiStore.getState().closePanel();

    const state = useUiStore.getState();
    expect(selectShowAside(state)).toBe(false);
    expect(selectWorkClosed(state)).toBe(true);
  });

  it("carries the panel tab across into the Library view", () => {
    useUiStore.getState().openSidePanel("findings");
    useUiStore.getState().setPanelTab("history");
    useUiStore.getState().openInLibrary();

    const state = useUiStore.getState();
    expect(state.view).toBe("library");
    expect(state.openArtifactId).toBe("findings");
    expect(state.libraryTab).toBe("history");
    expect(state.panelArtifactId).toBeNull();
  });
});

describe("the conversation column", () => {
  /**
   * It is a fourth fixed column in a shell whose minimum window is budgeted
   * pane by pane, so it has to be closable — and the state is its own, not the
   * aside's: collapsing the conversations must not take the Work pane with it.
   */
  it("collapses and reopens without touching the aside", () => {
    expect(useUiStore.getState().sessionsOpen).toBe(true);

    useUiStore.getState().closeSessions();
    expect(useUiStore.getState().sessionsOpen).toBe(false);
    expect(useUiStore.getState().workOpen).toBe(true);

    useUiStore.getState().openSessions();
    expect(useUiStore.getState().sessionsOpen).toBe(true);
  });

  it("has a width in the same store as the other three columns", () => {
    const { setPaneWidth } = useUiStore.getState();
    setPaneWidth("chatSessionsW", 9000);
    expect(useUiStore.getState().paneWidths.chatSessionsW).toBe(360);

    setPaneWidth("chatSessionsW", 10);
    expect(useUiStore.getState().paneWidths.chatSessionsW).toBe(200);
  });
});

describe("escape ladder", () => {
  it("consumes the palette, then the picker, then the panel, then defers", () => {
    const store = useUiStore.getState();
    store.setPaletteOpen(true);
    store.openSidePanel("findings");
    useUiStore.setState({ pickerOpen: true });

    expect(useUiStore.getState().handleEscape()).toBe("palette");
    expect(useUiStore.getState().handleEscape()).toBe("picker");
    expect(useUiStore.getState().handleEscape()).toBe("panel");
    // Nothing left for the UI to close — the caller denies the confirmation.
    expect(useUiStore.getState().handleEscape()).toBe("none");
    expect(useUiStore.getState().workOpen).toBe(true);
  });
});

describe("toast", () => {
  it("holds one slot and clears the previous timer", () => {
    vi.useFakeTimers();
    const { showToast } = useUiStore.getState();

    showToast("first");
    vi.advanceTimersByTime(TOAST_DURATION_MS - 100);
    showToast("second");

    // The first toast's timer must not fire and blank the second.
    vi.advanceTimersByTime(200);
    expect(useUiStore.getState().toast).toBe("second");

    vi.advanceTimersByTime(TOAST_DURATION_MS);
    expect(useUiStore.getState().toast).toBeNull();
  });
});

/**
 * `PUT /v1/artifacts/{id}/pin` made the server the authority. `oa-pins` stays
 * only as the optimistic cache: it shows a star before the round trip finishes
 * and survives a reload, and the server's own answer overwrites it.
 */
describe("pins", () => {
  const PINS_KEY = scopedKey(PINS_STORAGE_KEY, "/Users/dev/.openalpaca");

  beforeEach(() => {
    useStoreScope.setState({
      root: "/Users/dev/.openalpaca",
      phase: "restored",
      message: null,
    });
    useUiStore.setState({ pins: {} });
    localStorage.removeItem(PINS_KEY);
  });

  it("writes optimistically and persists to localStorage", () => {
    useUiStore.getState().setPin("findings", true);
    expect(useUiStore.getState().isPinned("findings")).toBe(true);
    expect(localStorage.getItem(PINS_KEY)).toBe('{"findings":true}');

    useUiStore.getState().setPin("findings", false);
    expect(useUiStore.getState().isPinned("findings")).toBe(false);
  });

  it("lets a server page overwrite the cache, disagreement and all", () => {
    useUiStore.getState().setPin("findings", true);
    useUiStore.getState().setPin("notes", true);

    // The rows came back saying `findings` is not pinned — the server wins.
    useUiStore.getState().syncPins({ findings: false });

    expect(useUiStore.getState().isPinned("findings")).toBe(false);
    // A row the page did not carry keeps whatever it had.
    expect(useUiStore.getState().isPinned("notes")).toBe(true);
    expect(localStorage.getItem(PINS_KEY)).toBe(
      '{"findings":false,"notes":true}',
    );
  });

  it("does not touch the store when a page agrees with the cache", () => {
    useUiStore.getState().setPin("findings", true);
    const before = useUiStore.getState().pins;

    useUiStore.getState().syncPins({ findings: true });

    // Identity matters: a new object every fetch would re-render every row.
    expect(useUiStore.getState().pins).toBe(before);
  });
});

/**
 * N-GUI-1: the pin cache is kept per served store (`oa-pins:<root>`), read
 * once the daemon has said which store it serves; the pane widths stay one
 * set per machine, loaded at first paint.
 */
describe("pins per served store (N-GUI-1)", () => {
  const KEY_A = scopedKey(PINS_STORAGE_KEY, "/stores/a");
  const KEY_B = scopedKey(PINS_STORAGE_KEY, "/stores/b");

  beforeEach(() => {
    useStoreScope.setState({ root: null, phase: "pending", message: null });
    useUiStore.setState({ pins: {} });
  });

  it("never writes the bare pin key", () => {
    useUiStore.getState().setPin("art-1", true);
    useUiStore.getState().syncPins({ "art-2": true });
    expect(localStorage.length).toBe(0);

    useStoreScope.getState().restore("/stores/a");
    useUiStore.getState().setPin("art-3", true);
    useUiStore.getState().syncPins({ "art-4": true });
    expect(localStorage.getItem(PINS_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(KEY_A)).not.toBeNull();
  });

  it("keeps the pins per store across a restart, and the widths for the machine from first paint", async () => {
    const widths = JSON.stringify({ ...PANE_DEFAULTS, workW: 500 });
    localStorage.setItem(KEY_A, '{"art-1":true}');
    localStorage.setItem(KEY_B, "{}");
    localStorage.setItem("oa-pane-widths", widths);

    const relaunch = async () => {
      vi.resetModules();
      const scope = (await import("./store-scope")).useStoreScope;
      const ui = (await import("./ui")).useUiStore;
      return { scope, ui };
    };

    let { scope, ui } = await relaunch();
    // Before any restore: the widths are the machine's, the pins nobody's.
    expect(ui.getState().paneWidths.workW).toBe(500);
    scope.getState().restore("/stores/a");
    ui.getState().restorePinsFor("/stores/a");
    expect(ui.getState().isPinned("art-1")).toBe(true);

    ({ scope, ui } = await relaunch());
    scope.getState().restore("/stores/b");
    ui.getState().restorePinsFor("/stores/b");
    expect(ui.getState().isPinned("art-1")).toBe(false);
    expect(ui.getState().paneWidths.workW).toBe(500);
    expect(localStorage.getItem("oa-pane-widths")).toBe(widths);
  });

  it("merges the pins changed while the store was unknown into the stored ones", () => {
    localStorage.setItem(KEY_A, '{"a":true,"b":true}');
    useUiStore.getState().setPin("b", false);
    useUiStore.getState().setPin("c", true);
    useUiStore.getState().syncPins({ d: true });

    useStoreScope.getState().restore("/stores/a");
    useUiStore.getState().restorePinsFor("/stores/a");
    const merged = { a: true, b: false, c: true, d: true };
    expect(useUiStore.getState().pins).toEqual(merged);
    expect(JSON.parse(localStorage.getItem(KEY_A) ?? "null")).toEqual(merged);
  });

  it("drops the pins changed while the store was unknown when the daemon is replaced", () => {
    localStorage.setItem(KEY_B, "{}");
    useUiStore.getState().setPin("e", true);
    useUiStore.getState().discardInterimPins();
    expect(useUiStore.getState().isPinned("e")).toBe(false);

    useStoreScope.getState().restore("/stores/b");
    useUiStore.getState().restorePinsFor("/stores/b");
    expect(useUiStore.getState().isPinned("e")).toBe(false);
    expect(
      JSON.parse(localStorage.getItem(KEY_B) ?? "null"),
    ).not.toHaveProperty("e");
  });
});

describe("the Library's two sides (storage design §13)", () => {
  it("switches between by-products and results and keeps the selection", () => {
    useUiStore.setState({ openArtifactId: "findings" });

    useUiStore.getState().setLibraryResults(true);
    expect(useUiStore.getState().libraryResults).toBe(true);
    expect(useUiStore.getState().openArtifactId).toBe("findings");

    useUiStore.getState().setLibraryResults(false);
    expect(useUiStore.getState().libraryResults).toBe(false);
  });

  it("opens a project file on the results side and a by-product on the other", () => {
    useUiStore.getState().openArtifact("written", true);
    expect(useUiStore.getState()).toMatchObject({
      view: "library",
      openArtifactId: "written",
      libraryResults: true,
    });

    useUiStore.getState().openArtifact("findings", false);
    expect(useUiStore.getState().libraryResults).toBe(false);
  });

  it("leaves the side as it was when the caller does not know the row's", () => {
    useUiStore.getState().setLibraryResults(true);
    useUiStore.getState().openArtifact("written");
    expect(useUiStore.getState().libraryResults).toBe(true);
  });

  it("carries a project file from the side panel onto the results side, on Preview", () => {
    useUiStore.getState().openSidePanel("written");
    useUiStore.getState().setPanelTab("history");
    useUiStore.getState().openInLibrary(true);

    expect(useUiStore.getState()).toMatchObject({
      view: "library",
      openArtifactId: "written",
      libraryResults: true,
      libraryTab: "preview",
      panelArtifactId: null,
    });
  });
});
