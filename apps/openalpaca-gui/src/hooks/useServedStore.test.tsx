/**
 * The window learns which store the daemon serves and restores that store's
 * project and pins (N-GUI-1; Astra's decisions of 2026-12-01 under the
 * owner's delegation): only for a verified `home_root`, holding Send until
 * the first answer, recovering on the same connection after a failure, and
 * never letting an answer of a daemon the window has left change the new
 * store or its storage.
 *
 * Store A is `/stores/a` behind `aaaa1111` at :9999, store B `/stores/b`
 * behind `bbbb2222` at :9998. A daemon change is the connection module's own
 * reconnect path (`refreshConnection`), which re-bootstraps and announces
 * the change.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useLayoutEffect, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ensureConnection,
  refreshConnection,
  resetConnection,
} from "@/lib/connection";
import { fixtureHost } from "@/lib/host/fixture";
import { qk } from "@/lib/query-keys";
import { PROJECT_STORAGE_KEY, useProjectStore } from "@/stores/project";
import { scopedKey, useStoreScope } from "@/stores/store-scope";
import { PINS_STORAGE_KEY, useUiStore } from "@/stores/ui";

import { useServedStore } from "./useServedStore";

/** The failure's message for an unusable home_root (L-10, word for word). */
const NO_STORE_FOLDER = "its answer named no store folder";

const A = {
  baseUrl: "http://127.0.0.1:9999",
  token: "test-token",
  instanceId: "aaaa1111",
};
const B = {
  baseUrl: "http://127.0.0.1:9998",
  token: "test-token",
  instanceId: "bbbb2222",
};

const PROJECT_A = scopedKey(PROJECT_STORAGE_KEY, "/stores/a");
const PROJECT_B = scopedKey(PROJECT_STORAGE_KEY, "/stores/b");
const PINS_A = scopedKey(PINS_STORAGE_KEY, "/stores/a");
const PINS_B = scopedKey(PINS_STORAGE_KEY, "/stores/b");

function statusBody(homeRoot: string, uptime = 60) {
  return {
    home_root: homeRoot,
    state_dir: `${homeRoot}/state`,
    db_path: `${homeRoot}/state/openalpaca.db`,
    project_root: null,
    started_at: "2026-12-01T09:00:00Z",
    uptime_secs: uptime,
    schema_version: 1,
    log_path: null,
    upload_bytes: 0,
    produced_bytes: 0,
    retention: {
      log_max_session_bytes: 268435456,
      log_max_total_bytes: 2147483648,
      log_retention_days: 0,
    },
    sessions: { last_sweep: null, dropped_records: 0 },
    routing: { resume_enabled: false },
  };
}

function status(homeRoot: string): Response {
  return new Response(JSON.stringify(statusBody(homeRoot)), { status: 200 });
}

function refused(): Response {
  return new Response(
    JSON.stringify({ error: { code: "INTERNAL", message: "boom" } }),
    { status: 500 },
  );
}

/** An answer the test releases by hand. */
function held<T = Response>() {
  let resolve: (answer: T) => void = () => {};
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

type Answer = () => Response | Promise<Response>;

/** Each daemon's `GET /v1/status` answer, by base URL; swapped per test. */
const answers: { a: Answer; b: Answer } = {
  a: () => status("/stores/a"),
  b: () => status("/stores/b"),
};

/** The `GET /v1/status` requests asked so far, by base URL. */
function statusAsks(base: string): number {
  return vi
    .mocked(globalThis.fetch)
    .mock.calls.filter(([input]) => String(input).startsWith(base)).length;
}

function resetAll(): void {
  if (vi.isMockFunction(globalThis.fetch))
    vi.mocked(globalThis.fetch).mockClear();
  resetConnection();
  fixtureHost!.answerConnection(A);
  answers.a = () => status("/stores/a");
  answers.b = () => status("/stores/b");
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
  useUiStore.setState({ pins: {} });
}

function newClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

function renderServed(client: QueryClient = newClient()) {
  const rendered = renderHook(() => useServedStore(), {
    wrapper: wrapperFor(client),
  });
  return { client, ...rendered };
}

/** The daemon behind the connection is replaced by B. */
async function switchToB(): Promise<void> {
  fixtureHost!.answerConnection(B);
  await act(() => refreshConnection());
}

beforeEach(() => {
  resetAll();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown) => {
      const url = String(input);
      if (!url.includes("/v1/status")) {
        throw new Error(`unexpected request ${url}`);
      }
      return url.startsWith(A.baseUrl) ? answers.a() : answers.b();
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useServedStore", () => {
  it("restores at a first start, with no connection before it", async () => {
    renderServed();
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useStoreScope.getState().root).toBe("/stores/a");
  });

  it("restores only a store the daemon names by an absolute folder, with its trailing separators trimmed", async () => {
    // (1) trailing separators trimmed.
    localStorage.setItem(
      PROJECT_A,
      JSON.stringify({ root: "/work/alpha", id: "id-a" }),
    );
    answers.a = () => status("/stores/a/");
    const first = renderServed();
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useStoreScope.getState().root).toBe("/stores/a");
    expect(useProjectStore.getState().path).toBe("/work/alpha");
    first.unmount();

    // (2) an empty, then a relative, home_root: a failed read, no key read.
    resetAll();
    localStorage.setItem(
      PROJECT_A,
      JSON.stringify({ root: "/work/alpha", id: "id-a" }),
    );
    localStorage.setItem(PINS_A, '{"art-1":true}');
    const reads = vi.spyOn(Storage.prototype, "getItem");
    try {
      answers.a = () => status("");
      const { client } = renderServed();
      await waitFor(() =>
        expect(useStoreScope.getState()).toMatchObject({
          phase: "failed",
          message: NO_STORE_FOLDER,
        }),
      );
      const asked = statusAsks(A.baseUrl);
      answers.a = () => status("stores/a");
      await act(() => client.invalidateQueries());
      await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(asked));
      expect(useStoreScope.getState()).toMatchObject({
        phase: "failed",
        message: NO_STORE_FOLDER,
      });
      expect(useProjectStore.getState().path).toBeNull();
      expect(useUiStore.getState().pins).toEqual({});
      expect(
        reads.mock.calls.filter(
          ([key]) =>
            key.startsWith(`${PROJECT_STORAGE_KEY}:`) ||
            key.startsWith(`${PINS_STORAGE_KEY}:`),
        ),
      ).toEqual([]);
    } finally {
      reads.mockRestore();
    }
  });

  it("holds the store not yet known while the first answer is slow, then restores", async () => {
    localStorage.setItem(
      PROJECT_A,
      JSON.stringify({ root: "/work/alpha", id: "id-a" }),
    );
    const slow = held();
    answers.a = () => slow.promise;
    renderServed();
    await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(0));
    expect(useStoreScope.getState().phase).toBe("pending");
    expect(useProjectStore.getState().path).toBeNull();

    await act(async () => slow.resolve(status("/stores/a")));
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useProjectStore.getState().path).toBe("/work/alpha");
  });

  it("carries the pane widths unchanged from one store to another", async () => {
    const paneWidths = { ...useUiStore.getState().paneWidths, workW: 500 };
    const stored = JSON.stringify(paneWidths);
    useUiStore.setState({ paneWidths });
    localStorage.setItem("oa-pane-widths", stored);
    const slowA = held();
    answers.a = () => slowA.promise;
    renderServed();
    await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(0));

    await switchToB();
    await waitFor(() =>
      expect(useStoreScope.getState().root).toBe("/stores/b"),
    );
    expect(useUiStore.getState().paneWidths.workW).toBe(500);
    expect(localStorage.getItem("oa-pane-widths")).toBe(stored);
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key === null || key === "oa-pane-widths") continue;
      expect(localStorage.getItem(key)).not.toContain("workW");
    }
    await act(async () => slowA.resolve(status("/stores/a")));
  });

  it("leaves the old global keys where they are, unread", async () => {
    const project = JSON.stringify({ root: "/work/old", id: "id-old" });
    localStorage.setItem(PROJECT_STORAGE_KEY, project);
    localStorage.setItem(PINS_STORAGE_KEY, '{"art-9":true}');
    renderServed();
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useProjectStore.getState().path).toBeNull();
    expect(useUiStore.getState().isPinned("art-9")).toBe(false);
    expect(localStorage.getItem(PROJECT_STORAGE_KEY)).toBe(project);
    expect(localStorage.getItem(PINS_STORAGE_KEY)).toBe('{"art-9":true}');
  });

  it("drops a status answer from the daemon the window has left, and leaves the new store's keys alone", async () => {
    const alpha = JSON.stringify({ root: "/work/alpha", id: "id-a" });
    const beta = JSON.stringify({ root: "/work/beta", id: "id-b" });
    const seed = () => {
      localStorage.setItem(PROJECT_A, alpha);
      localStorage.setItem(PROJECT_B, beta);
      localStorage.setItem(PINS_B, '{"art-b":true}');
    };

    // (1) A answers after the switch to B.
    seed();
    const slowA = held();
    const slowB = held();
    answers.a = () => slowA.promise;
    answers.b = () => slowB.promise;
    const first = renderServed();
    await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(0));
    await switchToB();
    await waitFor(() => expect(statusAsks(B.baseUrl)).toBeGreaterThan(0));
    expect(useStoreScope.getState().phase).toBe("pending");
    await act(async () => slowB.resolve(status("/stores/b")));
    await waitFor(() =>
      expect(useStoreScope.getState().root).toBe("/stores/b"),
    );
    expect(useProjectStore.getState().path).toBe("/work/beta");
    const snapshot = [
      localStorage.getItem(PROJECT_B),
      localStorage.getItem(PINS_B),
    ];
    await act(async () => slowA.resolve(status("/stores/a")));
    await act(async () => {});
    expect(useStoreScope.getState().root).toBe("/stores/b");
    expect(useProjectStore.getState().path).toBe("/work/beta");
    expect(useUiStore.getState().pins).toEqual({ "art-b": true });
    expect([
      localStorage.getItem(PROJECT_B),
      localStorage.getItem(PINS_B),
    ]).toEqual(snapshot);
    expect(localStorage.getItem(PROJECT_A)).toBe(alpha);
    expect(localStorage.getItem(PINS_A)).toBeNull();
    first.unmount();

    // (2) A answers while the reconnect to B has not landed yet.
    resetAll();
    seed();
    const slowA2 = held();
    answers.a = () => slowA2.promise;
    const second = renderServed();
    await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(0));
    const boot = held<unknown>();
    fixtureHost!.answerConnection(B);
    fixtureHost!.answerOnce("ensureDaemonRunning", () => boot.promise);
    let reconnecting: Promise<unknown> = Promise.resolve();
    act(() => {
      reconnecting = refreshConnection();
    });
    await act(async () => {});
    await act(async () => slowA2.resolve(status("/stores/a")));
    await act(async () => {});
    expect(useStoreScope.getState().phase).toBe("pending");
    expect(useProjectStore.getState().path).toBeNull();
    await act(async () => {
      boot.resolve(B);
      await reconnecting;
    });
    await waitFor(() =>
      expect(useStoreScope.getState().root).toBe("/stores/b"),
    );
    expect(useProjectStore.getState().path).toBe("/work/beta");
    second.unmount();

    // (3) A's answer commits, the connection moves before its effect runs.
    resetAll();
    seed();
    await act(() => ensureConnection());
    fixtureHost!.answerConnection(B);
    const slowA3 = held();
    answers.a = () => slowA3.promise;
    const client3 = newClient();
    const trip3 = { armed: true };
    const third = renderHook(
      () => {
        useServedStore();
        useLayoutEffect(() => {
          if (
            trip3.armed &&
            client3.getQueryData(qk.servedStore("aaaa1111")) !== undefined
          ) {
            trip3.armed = false;
            resetConnection();
          }
        });
      },
      { wrapper: wrapperFor(client3) },
    );
    await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(0));
    await act(async () => slowA3.resolve(status("/stores/a")));
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(trip3.armed).toBe(false);
    expect(useStoreScope.getState().root).toBe("/stores/b");
    expect(useProjectStore.getState().path).toBe("/work/beta");
    expect(localStorage.getItem(PROJECT_A)).toBe(alpha);
    expect(localStorage.getItem(PROJECT_B)).toBe(beta);
    third.unmount();

    // (4) the same ordering for a failure: Send stays held until B answers.
    resetAll();
    seed();
    await act(() => ensureConnection());
    fixtureHost!.answerConnection(B);
    answers.a = () => refused();
    const slowB4 = held();
    answers.b = () => slowB4.promise;
    const client4 = newClient();
    const trip4 = { armed: true };
    const fourth = renderHook(
      () => {
        useServedStore();
        useLayoutEffect(() => {
          if (
            trip4.armed &&
            client4.getQueryState(qk.servedStore("aaaa1111"))?.status ===
              "error"
          ) {
            trip4.armed = false;
            resetConnection();
          }
        });
      },
      { wrapper: wrapperFor(client4) },
    );
    await waitFor(() => expect(trip4.armed).toBe(false));
    await waitFor(() => expect(statusAsks(B.baseUrl)).toBeGreaterThan(1));
    expect(useStoreScope.getState().phase).toBe("pending");
    await act(async () => slowB4.resolve(status("/stores/b")));
    await waitFor(() =>
      expect(useStoreScope.getState().root).toBe("/stores/b"),
    );
    fourth.unmount();
  });

  it("falls back to no project when the store cannot be read, and recovers on the same connection", async () => {
    // (1) a refused read, then a resync's re-ask.
    localStorage.setItem(
      PROJECT_A,
      JSON.stringify({ root: "/work/alpha", id: "id-a" }),
    );
    localStorage.setItem(PINS_A, '{"art-1":true}');
    answers.a = () => refused();
    const first = renderServed();
    await waitFor(() => expect(useStoreScope.getState().phase).toBe("failed"));
    expect(useStoreScope.getState().message).toEqual(expect.any(String));
    expect(useStoreScope.getState().message).not.toBe("");
    expect(useProjectStore.getState().path).toBeNull();
    answers.a = () => status("/stores/a");
    await act(() => first.client.invalidateQueries());
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useProjectStore.getState().path).toBe("/work/alpha");
    expect(useUiStore.getState().isPinned("art-1")).toBe(true);
    first.unmount();

    // (2) a first bootstrap refused, then a later one that lands.
    resetAll();
    fixtureHost!.answerOnce("ensureDaemonRunning", () =>
      Promise.reject(new Error("the daemon would not start")),
    );
    const second = renderServed();
    await waitFor(() => expect(useStoreScope.getState().phase).toBe("failed"));
    await act(() => ensureConnection());
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useStoreScope.getState().root).toBe("/stores/a");
    second.unmount();

    // (3) refused while the connection stays the same: the 30 s re-ask.
    // It relies on the document not being hidden (vitest's jsdom is visual
    // by default): a hidden window asks at the first tick after it is shown.
    resetAll();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    answers.a = () => refused();
    renderServed();
    await waitFor(() => expect(useStoreScope.getState().phase).toBe("failed"));
    answers.a = () => status("/stores/a");
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    const asked = statusAsks(A.baseUrl);
    await act(() => vi.advanceTimersByTimeAsync(90_000));
    expect(statusAsks(A.baseUrl)).toBe(asked);
  });

  it("drops what was changed while the store was unknown when the daemon is replaced", async () => {
    const beta = JSON.stringify({ root: "/work/beta", id: "id-b" });

    for (const failedFirst of [false, true]) {
      resetAll();
      localStorage.setItem(PROJECT_B, beta);
      const slowA = held();
      answers.a = failedFirst ? () => refused() : () => slowA.promise;
      const slowB = held();
      answers.b = () => slowB.promise;
      const rendered = renderServed();
      if (failedFirst) {
        await waitFor(() =>
          expect(useStoreScope.getState().phase).toBe("failed"),
        );
      } else {
        await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(0));
      }
      act(() => {
        useProjectStore.getState().setPath("/work/x", "id-x");
        useUiStore.getState().setPin("art-3", true);
      });

      await switchToB();
      expect(useProjectStore.getState().path).toBeNull();
      expect(useUiStore.getState().isPinned("art-3")).toBe(false);
      expect(localStorage.length).toBe(1);
      expect(localStorage.getItem(PROJECT_B)).toBe(beta);
      // Send is held again only if it was held: a failure stays a failure.
      expect(useStoreScope.getState().phase).toBe(
        failedFirst ? "failed" : "pending",
      );

      await act(async () => slowB.resolve(status("/stores/b")));
      await waitFor(() =>
        expect(useStoreScope.getState().root).toBe("/stores/b"),
      );
      expect(useProjectStore.getState().path).toBe("/work/beta");
      expect(useUiStore.getState().isPinned("art-3")).toBe(false);
      await act(async () => slowA.resolve(status("/stores/a")));
      rendered.unmount();
    }
  });

  it("does nothing on a daemon change once the store is restored", async () => {
    renderServed();
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    act(() => useProjectStore.getState().setPath("/work/alpha", "id-a"));
    const asked = statusAsks(A.baseUrl) + statusAsks(B.baseUrl);

    await switchToB();
    await act(async () => {});
    expect(useStoreScope.getState()).toMatchObject({
      phase: "restored",
      root: "/stores/a",
    });
    expect(useProjectStore.getState().path).toBe("/work/alpha");
    expect(statusAsks(A.baseUrl) + statusAsks(B.baseUrl)).toBe(asked);
  });

  it("through the real recovery, keeps a started chat's project and a choice made in the moment, and merges the pins", async () => {
    // (1) a started chat holds its project through a late recovery.
    const alpha = JSON.stringify({ root: "/work/alpha", id: "id-a" });
    localStorage.setItem(PROJECT_A, alpha);
    answers.a = () => refused();
    const first = renderServed();
    await waitFor(() => expect(useStoreScope.getState().phase).toBe("failed"));
    expect(useProjectStore.getState().noteChatStarted()).not.toBeNull();
    answers.a = () => status("/stores/a");
    await act(() => first.client.invalidateQueries());
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useProjectStore.getState().path).toBeNull();
    const deferred = useProjectStore.getState().deferred;
    expect(deferred).toEqual({ project: { path: "/work/alpha", id: "id-a" } });
    expect(localStorage.getItem(PROJECT_A)).toBe(alpha);
    // A later answer on the observed key runs the stores' restore no more.
    const asked = statusAsks(A.baseUrl);
    await act(async () => {
      first.client.setQueryData(
        qk.servedStore("aaaa1111"),
        statusBody("/stores/a", 61),
      );
      await new Promise((done) => setTimeout(done, 0));
    });
    expect(statusAsks(A.baseUrl)).toBe(asked);
    expect(useProjectStore.getState().path).toBeNull();
    expect(useProjectStore.getState().deferred).toBe(deferred);
    expect(localStorage.getItem(PROJECT_A)).toBe(alpha);
    first.unmount();

    // (2) a choice made in the moment wins; pins merge.
    resetAll();
    localStorage.setItem(PROJECT_A, alpha);
    localStorage.setItem(PINS_A, '{"art-1":true}');
    const slow = held();
    answers.a = () => slow.promise;
    renderServed();
    await waitFor(() => expect(statusAsks(A.baseUrl)).toBeGreaterThan(0));
    act(() => {
      useProjectStore.getState().setPath("/work/chosen", "id-c");
      useUiStore.getState().setPin("art-7", true);
    });
    await act(async () => slow.resolve(status("/stores/a")));
    await waitFor(() =>
      expect(useStoreScope.getState().phase).toBe("restored"),
    );
    expect(useProjectStore.getState().path).toBe("/work/chosen");
    expect(JSON.parse(localStorage.getItem(PROJECT_A) ?? "null")).toEqual({
      root: "/work/chosen",
      id: "id-c",
    });
    expect(useUiStore.getState().isPinned("art-1")).toBe(true);
    expect(useUiStore.getState().isPinned("art-7")).toBe(true);
    expect(JSON.parse(localStorage.getItem(PINS_A) ?? "null")).toEqual({
      "art-1": true,
      "art-7": true,
    });
  });
});
