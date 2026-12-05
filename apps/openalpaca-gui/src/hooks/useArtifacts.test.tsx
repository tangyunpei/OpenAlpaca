/**
 * An image's content URL carries the token in its query, so a view that drew
 * one is drawn again when the connection is read again (TOKEN-REREAD,
 * `tasks/pending-decisions.md` §1 _Rev 93_ (b)): the `<img>` then loads with
 * the token the daemon honours now, and `ImagePreview` gives the new URL its
 * own attempt even after the old one failed.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useLayoutEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getArtifactDiff, getArtifactText } from "@/lib/api/artifacts";
import {
  bootstrapConnection,
  ensureConnection,
  refreshConnection,
  resetConnection,
} from "@/lib/connection";
import { fixtureHost } from "@/lib/host/fixture";
import { scopedKey, useStoreScope } from "@/stores/store-scope";
import { PINS_STORAGE_KEY, useUiStore } from "@/stores/ui";

import {
  useArtifactContentUrl,
  useArtifactDiff,
  useArtifacts,
  useArtifactText,
  useTogglePin,
} from "./useArtifacts";

// Only the two reads the id-guard tests observe; the tests above use the
// real `artifactContentUrl` and the connection through the fixture host.
vi.mock("@/lib/api/artifacts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/artifacts")>()),
  getArtifactDiff: vi.fn(async (id: string, from: number, to: number) => ({
    id,
    from,
    to,
  })),
  getArtifactText: vi.fn(async () => "text"),
}));

function serving(token: string): void {
  fixtureHost!.answerConnection({
    baseUrl: "http://127.0.0.1:51823",
    token,
    instanceId: "i-1",
    daemonPath: null,
  });
}

beforeEach(() => {
  resetConnection();
});

afterEach(() => {
  fixtureHost!.reset();
});

describe("useArtifactContentUrl", () => {
  it("is null before the connection is read, and for no artifact", async () => {
    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => useArtifactContentUrl(id),
      { initialProps: { id: "a 1" as string | null } },
    );
    expect(result.current).toBeNull();

    serving("t1");
    await act(async () => {
      await bootstrapConnection();
    });
    rerender({ id: null });
    expect(result.current).toBeNull();
  });

  it("is drawn again with the token the connection was read again for", async () => {
    serving("t1");
    await bootstrapConnection();
    const { result } = renderHook(() => useArtifactContentUrl("a 1"));
    expect(result.current).toBe(
      "http://127.0.0.1:51823/v1/artifacts/a%201/content?token=t1",
    );

    serving("t2");
    await act(async () => {
      await refreshConnection();
    });
    expect(result.current).toBe(
      "http://127.0.0.1:51823/v1/artifacts/a%201/content?token=t2",
    );

    act(() => resetConnection());
    expect(result.current).toBeNull();
  });
});

/**
 * The id-guarded reads ask the daemon only when every clause of their guard
 * holds: each clause alone false keeps the query idle, and a manual refetch
 * of a query with no id never asks and ends in the error state.
 */

/** A client of its own per case, with no retry: a failed read ends at once. */
function client(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

function wrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("useArtifactDiff", () => {
  beforeEach(() => {
    vi.mocked(getArtifactDiff).mockClear();
  });

  it("asks only with an id and a pair to compare", async () => {
    const idle: [string, string | null, number, number][] = [
      ["no id", null, 1, 2],
      ["from below 1", "a-1", 0, 2],
      ["to not after from", "a-1", 2, 2],
    ];
    for (const [clause, id, from, to] of idle) {
      const { result, unmount } = renderHook(
        () => useArtifactDiff(id, from, to),
        { wrapper: wrapper(client()) },
      );
      await act(async () => {});
      expect(getArtifactDiff, clause).not.toHaveBeenCalled();
      expect(result.current.status, clause).toBe("pending");
      expect(result.current.fetchStatus, clause).toBe("idle");
      expect(result.current.isEnabled, clause).toBe(false);
      unmount();
    }

    const { result } = renderHook(() => useArtifactDiff("a-1", 1, 2), {
      wrapper: wrapper(client()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getArtifactDiff).toHaveBeenCalledTimes(1);
    expect(vi.mocked(getArtifactDiff).mock.calls[0]?.slice(0, 3)).toEqual([
      "a-1",
      1,
      2,
    ]);
  });

  it("a manual refetch with no id never asks the daemon and ends in the error state", async () => {
    // Only to keep the library's development-build log out of the output.
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { result } = renderHook(() => useArtifactDiff(null, 1, 2), {
        wrapper: wrapper(client()),
      });
      const refetched = await act(() => result.current.refetch());
      expect(getArtifactDiff).not.toHaveBeenCalled();
      expect(refetched.isError).toBe(true);
      expect(refetched.status).toBe("error");
    } finally {
      quiet.mockRestore();
    }
  });
});

describe("useArtifactText", () => {
  beforeEach(() => {
    vi.mocked(getArtifactText).mockClear();
  });

  it("asks only with an id and the caller's go-ahead", async () => {
    const idle: [string, string | null, boolean][] = [
      ["no id", null, true],
      ["not enabled", "a-1", false],
    ];
    for (const [clause, id, enabled] of idle) {
      const { result, unmount } = renderHook(
        () => useArtifactText(id, enabled),
        { wrapper: wrapper(client()) },
      );
      await act(async () => {});
      expect(getArtifactText, clause).not.toHaveBeenCalled();
      expect(result.current.status, clause).toBe("pending");
      expect(result.current.fetchStatus, clause).toBe("idle");
      expect(result.current.isEnabled, clause).toBe(false);
      unmount();
    }

    const { result } = renderHook(() => useArtifactText("a-1", true), {
      wrapper: wrapper(client()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getArtifactText).toHaveBeenCalledTimes(1);
    expect(vi.mocked(getArtifactText).mock.calls[0]?.[0]).toBe("a-1");
  });
});

/**
 * N-GUI-1: while the window does not yet know which store the daemon serves,
 * an answer of a daemon it has since left writes no pin — a pin answered
 * after the daemon was replaced in that moment, and a list page whose
 * connection moved before it was mirrored.
 */
describe("pins while the served store is not yet known (N-GUI-1)", () => {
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
  const PINS_A = scopedKey(PINS_STORAGE_KEY, "/stores/a");
  const PINS_B = scopedKey(PINS_STORAGE_KEY, "/stores/b");

  function row(id: string, pinned: boolean) {
    return {
      id,
      name: `${id}.md`,
      kind: "document",
      mime_type: "text/markdown",
      size_bytes: 10,
      task_id: null,
      task_title: null,
      agent_id: null,
      agent_template_id: null,
      version: 1,
      version_count: 1,
      summary: null,
      metadata: null,
      created_at: "2026-12-01T09:00:00Z",
      updated_at: "2026-12-01T09:00:00Z",
      origin: "agent",
      pinned,
      missing: false,
      path: `/stores/a/artifacts/${id}.md`,
      project_root: null,
      rel_path: `${id}.md`,
      in_project: false,
      openable: true,
    };
  }

  function reset(): void {
    resetConnection();
    localStorage.clear();
    useStoreScope.setState({ root: null, phase: "pending", message: null });
    useUiStore.setState({ pins: {} });
  }

  afterEach(() => {
    reset();
    vi.unstubAllGlobals();
  });

  it("a pin answered after the daemon changed while the store was unknown leaves the new store's pins alone", async () => {
    let answer: (response: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown, init?: RequestInit) => {
        const url = String(input);
        if ((init?.method ?? "GET") === "PUT" && url.includes("/pin")) {
          return await new Promise<Response>((resolve) => {
            answer = resolve;
          });
        }
        return new Response(JSON.stringify({ artifacts: [], total: 0 }), {
          status: 200,
        });
      }),
    );
    const puts = () =>
      vi
        .mocked(globalThis.fetch)
        .mock.calls.filter(([, init]) => init?.method === "PUT").length;
    const pinned = (value: boolean) =>
      new Response(JSON.stringify({ id: "art-9", pinned: value }), {
        status: 200,
      });

    const cases = [
      "success after a replacement",
      "error after a replacement",
      "restored at the click",
      "restored before the replacement",
    ] as const;
    for (const which of cases) {
      reset();
      localStorage.setItem(PINS_B, "{}");
      fixtureHost!.answerConnection(A);
      await act(() => ensureConnection());
      if (which === "restored at the click") {
        useStoreScope.getState().restore("/stores/a");
      }
      if (which === "error after a replacement") {
        useUiStore.getState().setPin("art-9", true);
      }
      const { result, unmount } = renderHook(() => useTogglePin(), {
        wrapper: wrapper(client()),
      });
      const asked = puts();
      // In the last case the click takes the pin off and the daemon answers
      // it pinned, so only the answer being written can make it pinned.
      act(() =>
        result.current.mutate({
          id: "art-9",
          pinned:
            which !== "error after a replacement" &&
            which !== "restored before the replacement",
        }),
      );
      await waitFor(() => expect(puts()).toBe(asked + 1));
      if (which === "restored before the replacement") {
        useStoreScope.getState().restore("/stores/a");
        useUiStore.getState().restorePinsFor("/stores/a");
      }

      fixtureHost!.answerConnection(B);
      await act(() => refreshConnection());
      if (useStoreScope.getState().phase !== "restored") {
        // What the window does at that replacement (no AppFrame here).
        useUiStore.getState().discardInterimPins();
      }
      await act(async () =>
        answer(
          which === "error after a replacement"
            ? new Response(
                JSON.stringify({ error: { code: "INTERNAL", message: "x" } }),
                { status: 500 },
              )
            : pinned(true),
        ),
      );
      await waitFor(() => expect(result.current.isPending).toBe(false));

      if (which === "success after a replacement") {
        expect(useUiStore.getState().isPinned("art-9")).toBe(false);
        useStoreScope.getState().restore("/stores/b");
        useUiStore.getState().restorePinsFor("/stores/b");
        expect(localStorage.getItem(PINS_B)).toBe("{}");
        expect(useUiStore.getState().isPinned("art-9")).toBe(false);
      } else if (which === "error after a replacement") {
        expect(useUiStore.getState().isPinned("art-9")).toBe(false);
      } else {
        expect(useUiStore.getState().isPinned("art-9")).toBe(true);
        expect(JSON.parse(localStorage.getItem(PINS_A) ?? "null")).toEqual({
          "art-9": true,
        });
      }
      unmount();
    }
  });

  it("a list page from a daemon the window has left is not mirrored while the store is unknown", async () => {
    let first = true;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: unknown) => {
        const url = String(input);
        if (url.includes("/v1/artifacts") && first) {
          first = false;
          return new Response(
            JSON.stringify({ artifacts: [row("art-9", true)], total: 1 }),
            { status: 200 },
          );
        }
        return await new Promise<Response>(() => {});
      }),
    );
    fixtureHost!.answerConnection(A);
    await act(() => ensureConnection());
    const queryClient = client();
    const trip = { armed: true };
    renderHook(
      () => {
        const page = useArtifacts();
        useLayoutEffect(() => {
          if (trip.armed && page.data !== undefined) {
            // The connection moves, and the cache is dropped, in the very
            // commit that first shows A's page — as an instance change does.
            trip.armed = false;
            resetConnection();
            queryClient.clear();
          }
        });
      },
      { wrapper: wrapper(queryClient) },
    );
    await waitFor(() => expect(trip.armed).toBe(false));
    await act(async () => {});
    expect(useUiStore.getState().isPinned("art-9")).toBe(false);
  });
});
