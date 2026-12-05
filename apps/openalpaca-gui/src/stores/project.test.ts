import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  isAbsolutePath,
  normalizeProjectPath,
  parseStoredProject,
  PROJECT_STORAGE_KEY,
  useProjectStore,
  workspaceOption,
} from "./project";
import { scopedKey, useStoreScope } from "./store-scope";

/** The served store these tests restore on, and its project key. */
const ROOT = "/Users/dev/.openalpaca";
const KEY = scopedKey(PROJECT_STORAGE_KEY, ROOT);
const KEY_A = scopedKey(PROJECT_STORAGE_KEY, "/stores/a");
const KEY_B = scopedKey(PROJECT_STORAGE_KEY, "/stores/b");

describe("isAbsolutePath", () => {
  it("accepts what the daemon can resolve on either platform", () => {
    expect(isAbsolutePath("/Users/dev/openalpaca")).toBe(true);
    expect(isAbsolutePath("C:\\code\\app")).toBe(true);
    expect(isAbsolutePath("C:/code/app")).toBe(true);
    expect(isAbsolutePath("\\\\server\\share")).toBe(true);
  });

  it("rejects a relative path, which the daemon never takes as a project", () => {
    expect(isAbsolutePath("openalpaca")).toBe(false);
    expect(isAbsolutePath("./openalpaca")).toBe(false);
    expect(isAbsolutePath("../openalpaca")).toBe(false);
    // The daemon does not expand `~`: to it `~/code/app` is a relative path.
    expect(isAbsolutePath("~/code/app")).toBe(false);
  });
});

describe("normalizeProjectPath", () => {
  it("treats blank and unusable values as no project", () => {
    expect(normalizeProjectPath(null)).toBeNull();
    expect(normalizeProjectPath("")).toBeNull();
    expect(normalizeProjectPath("   ")).toBeNull();
    expect(normalizeProjectPath("relative/path")).toBeNull();
  });

  it("trims surrounding space and a trailing separator", () => {
    expect(normalizeProjectPath("  /Users/dev/app  ")).toBe("/Users/dev/app");
    expect(normalizeProjectPath("/Users/dev/app/")).toBe("/Users/dev/app");
    // A bare root survives — it is a path, not a separator to strip.
    expect(normalizeProjectPath("/")).toBe("/");
  });
});

describe("workspaceOption", () => {
  it("omits the field entirely when no project is chosen", () => {
    expect(workspaceOption(null)).toEqual({});
    expect("workspacePath" in workspaceOption(null)).toBe(false);
  });

  it("carries the path when one is", () => {
    expect(workspaceOption("/Users/dev/app")).toEqual({
      workspacePath: "/Users/dev/app",
    });
  });
});

describe("useProjectStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useStoreScope.setState({ root: null, phase: "pending", message: null });
    useProjectStore.setState({
      path: null,
      id: null,
      choice: null,
      starts: [],
      deferred: null,
      appChange: null,
    });
  });

  it("keeps the root and the id the daemon answered, so a re-point made elsewhere can be followed", () => {
    useStoreScope.getState().restore(ROOT);
    useProjectStore.getState().setPath("/Users/dev/app", "6f1c2a3b-4d5e");
    expect(useProjectStore.getState().path).toBe("/Users/dev/app");
    expect(useProjectStore.getState().id).toBe("6f1c2a3b-4d5e");
    expect(JSON.parse(localStorage.getItem(KEY) ?? "null")).toEqual({
      root: "/Users/dev/app",
      id: "6f1c2a3b-4d5e",
    });
  });

  it("holds no id for a path set without one, and none once cleared", () => {
    useProjectStore.getState().setPath("/Users/dev/app", "6f1c2a3b-4d5e");
    useProjectStore.getState().setPath("/Users/dev/other");
    expect(useProjectStore.getState().id).toBeNull();
    useProjectStore.getState().setPath("/Users/dev/app", "6f1c2a3b-4d5e");
    useProjectStore.getState().setPath(null);
    expect(useProjectStore.getState().id).toBeNull();
  });

  it("clearing removes the stored value rather than storing an empty one", () => {
    useStoreScope.getState().restore(ROOT);
    useProjectStore.getState().setPath("/Users/dev/app");
    useProjectStore.getState().setPath(null);
    expect(useProjectStore.getState().path).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it("reads back the root and the id it stored, after a restart", async () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ root: "/Users/dev/app", id: "6f1c2a3b-4d5e" }),
    );
    vi.resetModules();
    const scope = (await import("./store-scope")).useStoreScope;
    const project = (await import("./project")).useProjectStore;
    scope.getState().restore(ROOT);
    project.getState().restoreFor(ROOT);
    const restarted = project.getState();
    expect(restarted.path).toBe("/Users/dev/app");
    expect(restarted.id).toBe("6f1c2a3b-4d5e");
  });

  it("reads a root an earlier build stored alone as that root, with no id", () => {
    expect(parseStoredProject("/Users/dev/app")).toEqual({
      path: "/Users/dev/app",
      id: null,
    });
  });

  it("reads a stored value it cannot use as no project", async () => {
    for (const raw of [
      JSON.stringify({ id: "6f1c2a3b-4d5e" }),
      JSON.stringify({ root: "code/app", id: "6f1c2a3b-4d5e" }),
      "code/app",
    ]) {
      localStorage.setItem(KEY, raw);
      vi.resetModules();
      const scope = (await import("./store-scope")).useStoreScope;
      const project = (await import("./project")).useProjectStore;
      scope.getState().restore(ROOT);
      project.getState().restoreFor(ROOT);
      const restarted = project.getState();
      expect(restarted.path).toBeNull();
      expect(restarted.id).toBeNull();
    }
  });

  it("refuses a path the daemon could not resolve", () => {
    useProjectStore.getState().setPath("code/app");
    expect(useProjectStore.getState().path).toBeNull();
  });

  it("keeps a project chosen while the store is not yet known, and saves it under the store", () => {
    const stored = JSON.stringify({ root: "/work/alpha", id: "id-a" });
    localStorage.setItem(KEY_A, stored);
    useProjectStore.getState().setPath("/work/chosen", "id-c");
    // Nothing written while the store is unknown — never the bare key.
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem(KEY_A)).toBe(stored);
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBeNull();

    useStoreScope.getState().restore("/stores/a");
    useProjectStore.getState().restoreFor("/stores/a");
    expect(useProjectStore.getState()).toMatchObject({
      path: "/work/chosen",
      id: "id-c",
    });
    expect(JSON.parse(localStorage.getItem(KEY_A) ?? "null")).toEqual({
      root: "/work/chosen",
      id: "id-c",
    });
  });

  it("keeps no project when one was cleared while the store was not yet known", () => {
    const stored = JSON.stringify({ root: "/work/alpha", id: "id-a" });
    localStorage.setItem(KEY_A, stored);
    useProjectStore.getState().setPath("/work/q", "id-q");
    useProjectStore.getState().setPath(null);
    useStoreScope.getState().restore("/stores/a");
    useProjectStore.getState().restoreFor("/stores/a");
    expect(useProjectStore.getState().path).toBeNull();
    expect(localStorage.getItem(KEY_A)).toBeNull();

    // A Clear pressed with no project shown (to empty the typed field)
    // records nothing, so the stored project comes back untouched.
    localStorage.clear();
    localStorage.setItem(KEY_A, stored);
    useStoreScope.setState({ root: null, phase: "pending", message: null });
    useProjectStore.setState({ path: null, id: null, choice: null });
    useProjectStore.getState().setPath(null);
    useStoreScope.getState().restore("/stores/a");
    useProjectStore.getState().restoreFor("/stores/a");
    expect(useProjectStore.getState().path).toBe("/work/alpha");
    expect(localStorage.getItem(KEY_A)).toBe(stored);
  });

  it("drops a project chosen while the store was unknown when the daemon is replaced", () => {
    localStorage.setItem(
      KEY_B,
      JSON.stringify({ root: "/work/beta", id: "id-b" }),
    );
    useProjectStore.getState().setPath("/work/x", "id-x");
    useProjectStore.getState().discardInterim();
    expect(useProjectStore.getState().path).toBeNull();

    useStoreScope.getState().restore("/stores/b");
    useProjectStore.getState().restoreFor("/stores/b");
    expect(useProjectStore.getState().path).toBe("/work/beta");
  });

  it("holds a started chat's project and keeps the restored one for the next new chat", () => {
    const store = () => useProjectStore.getState();
    const alpha = JSON.stringify({ root: "/work/alpha", id: "id-a" });
    const beta = JSON.stringify({ root: "/work/beta", id: "id-b" });
    const fresh = () => {
      localStorage.clear();
      useStoreScope.setState({ root: null, phase: "pending", message: null });
      useProjectStore.setState({
        path: null,
        id: null,
        choice: null,
        starts: [],
        deferred: null,
        appChange: null,
      });
    };
    const restoreOn = (root: string) => {
      useStoreScope.getState().restore(root);
      store().restoreFor(root);
    };

    // A start while the read has failed, its ticket left (accepted).
    useStoreScope.getState().fail("boom");
    expect(store().noteChatStarted()).not.toBeNull();
    localStorage.setItem(KEY_A, alpha);
    restoreOn("/stores/a");
    expect(store().path).toBeNull();
    expect(localStorage.getItem(KEY_A)).toBe(alpha);
    const deferred = store().deferred;
    expect(deferred).toEqual({ project: { path: "/work/alpha", id: "id-a" } });
    // Clear pressed with no project shown changes nothing.
    store().setPath(null);
    expect(localStorage.getItem(KEY_A)).toBe(alpha);
    expect(store().deferred).toBe(deferred);
    // Only the value read at the click is adopted.
    store().adoptDeferred({ project: { path: "/work/alpha", id: "id-a" } });
    expect(store().path).toBeNull();
    store().adoptDeferred(deferred);
    expect(store().path).toBe("/work/alpha");
    expect(store().deferred).toBeNull();
    // An ordinary New chat, with nothing deferred, changes nothing.
    store().adoptDeferred(null);
    expect(store()).toMatchObject({ path: "/work/alpha", id: "id-a" });
    // Once restored, a start holds nothing.
    const starts = store().starts;
    expect(store().noteChatStarted()).toBeNull();
    expect(store().starts).toBe(starts);

    // AD-5 (i): a project chosen and a chat started, then the daemon replaced.
    fresh();
    useStoreScope.getState().fail("boom");
    store().setPath("/work/x", "id-x");
    store().noteChatStarted();
    store().discardInterim();
    expect(store().path).toBe("/work/x");
    localStorage.setItem(KEY_B, beta);
    restoreOn("/stores/b");
    expect(store().path).toBe("/work/x");
    expect(store().deferred).toEqual({
      project: { path: "/work/beta", id: "id-b" },
    });
    expect(localStorage.getItem(KEY_B)).toBe(beta);

    // (ii) the new store holds no project: "no project" waits.
    fresh();
    useStoreScope.getState().fail("boom");
    store().setPath("/work/x", "id-x");
    store().noteChatStarted();
    store().discardInterim();
    restoreOn("/stores/b");
    expect(store().path).toBe("/work/x");
    const none = store().deferred;
    expect(none).toEqual({ project: null });
    expect(localStorage.getItem(KEY_B)).toBeNull();
    store().adoptDeferred(none);
    expect(store().path).toBeNull();

    // (iii) as (i), then the person clears the project they see.
    fresh();
    useStoreScope.getState().fail("boom");
    store().setPath("/work/x", "id-x");
    store().noteChatStarted();
    store().discardInterim();
    localStorage.setItem(KEY_B, beta);
    restoreOn("/stores/b");
    const waiting = store().deferred;
    store().setPath(null);
    expect(store().path).toBeNull();
    expect(localStorage.getItem(KEY_B)).toBe(beta);
    expect(store().deferred).toBe(waiting);

    // (iv) the same clear before the new store answers records no clear.
    fresh();
    useStoreScope.getState().fail("boom");
    store().setPath("/work/x", "id-x");
    store().noteChatStarted();
    store().discardInterim();
    store().setPath(null);
    expect(store().path).toBeNull();
    expect(store().choice).toBeNull();
    localStorage.setItem(KEY_B, beta);
    restoreOn("/stores/b");
    expect(store().path).toBeNull();
    expect(store().deferred).toEqual({
      project: { path: "/work/beta", id: "id-b" },
    });
    expect(localStorage.getItem(KEY_B)).toBe(beta);

    // (v) (a) a follow of the held project before the new store answers.
    fresh();
    useStoreScope.getState().fail("boom");
    store().setPath("/work/x", "id-x");
    store().noteChatStarted();
    store().discardInterim();
    store().followProject("/work/x2", "id-x");
    expect(store().path).toBe("/work/x2");
    expect(store().choice).toBeNull();
    localStorage.setItem(KEY_B, beta);
    restoreOn("/stores/b");
    expect(store().path).toBe("/work/x2");
    expect(store().deferred).toEqual({
      project: { path: "/work/beta", id: "id-b" },
    });
    expect(localStorage.getItem(KEY_B)).toBe(beta);
    // (b) and once restored, with the store's project waiting.
    const held = store().deferred;
    store().followProject("/work/x3", "id-x");
    expect(store().path).toBe("/work/x3");
    expect(localStorage.getItem(KEY_B)).toBe(beta);
    expect(store().deferred).toBe(held);

    // (c) with nothing waiting a follow is saved, as today.
    fresh();
    restoreOn("/stores/a");
    store().setPath("/work/a", "id-a");
    store().followProject("/work/a2", "id-a");
    expect(JSON.parse(localStorage.getItem(KEY_A) ?? "null")).toEqual({
      root: "/work/a2",
      id: "id-a",
    });

    // (d) a choice made in the moment moves with the follow.
    fresh();
    store().setPath("/work/c", "id-c");
    store().followProject("/work/c2", "id-c");
    restoreOn("/stores/a");
    expect(store().path).toBe("/work/c2");
    expect(JSON.parse(localStorage.getItem(KEY_A) ?? "null")).toEqual({
      root: "/work/c2",
      id: "id-c",
    });
  });

  it("a refused start counts for nothing, even when the store answers before the refusal", () => {
    const store = () => useProjectStore.getState();
    const alpha = JSON.stringify({ root: "/work/alpha", id: "id-a" });
    const fresh = () => {
      localStorage.clear();
      localStorage.setItem(KEY_A, alpha);
      useStoreScope.setState({ root: null, phase: "failed", message: "x" });
      useProjectStore.setState({
        path: null,
        id: null,
        choice: null,
        starts: [],
        deferred: null,
        appChange: null,
      });
    };
    const restoreOn = (root: string) => {
      useStoreScope.getState().restore(root);
      store().restoreFor(root);
    };

    // (1) refused before the store answers.
    fresh();
    store().withdrawStart(store().noteChatStarted());
    restoreOn("/stores/a");
    expect(store().path).toBe("/work/alpha");
    expect(store().deferred).toBeNull();

    // (2) refused after the store answered: the saved project comes back.
    fresh();
    const ticket = store().noteChatStarted();
    restoreOn("/stores/a");
    expect(store().path).toBeNull();
    expect(store().deferred?.project?.path).toBe("/work/alpha");
    store().withdrawStart(ticket);
    expect(store().path).toBe("/work/alpha");
    expect(store().deferred).toBeNull();
    expect(localStorage.getItem(KEY_A)).toBe(alpha);

    // (3) an accepted start keeps the hold when another is refused.
    fresh();
    store().noteChatStarted();
    const refused = store().noteChatStarted();
    restoreOn("/stores/a");
    store().withdrawStart(refused);
    expect(store().path).toBeNull();
    expect(store().deferred?.project?.path).toBe("/work/alpha");
  });

  it("keeps each store's project apart, and gives a store back its own after a restart", async () => {
    useStoreScope.getState().restore("/stores/a");
    useProjectStore.getState().restoreFor("/stores/a");
    useProjectStore.getState().setPath("/work/alpha", "id-a");

    const relaunchOn = async (root: string) => {
      vi.resetModules();
      const scope = (await import("./store-scope")).useStoreScope;
      const project = (await import("./project")).useProjectStore;
      scope.getState().restore(root);
      project.getState().restoreFor(root);
      return project;
    };

    let project = await relaunchOn("/stores/b");
    expect(project.getState().path).toBeNull();
    project.getState().setPath("/work/beta", "id-b");

    project = await relaunchOn("/stores/a");
    expect(project.getState()).toMatchObject({
      path: "/work/alpha",
      id: "id-a",
    });
    project = await relaunchOn("/stores/b");
    expect(project.getState().path).toBe("/work/beta");
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBeNull();
  });
});
