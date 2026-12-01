/**
 * `useMemoryRevision` asks the daemon for a kept copy only when it has both
 * the note's id and the revision: either alone missing keeps the query idle.
 *
 * The HTTP function is replaced by a partial module mock, the form
 * `useWorkspaces.test.tsx` uses, so no connection is read.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getMemory } from "@/lib/api/memories";
import { qk } from "@/lib/query-keys";

import { useMemoryNote, useMemoryRevision, useNoteTitles } from "./useMemories";

vi.mock("@/lib/api/memories", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/memories")>()),
  getMemory: vi.fn(async (id: string) => ({ id, title: "A note" })),
}));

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

beforeEach(() => {
  vi.mocked(getMemory).mockClear();
});

describe("useMemoryRevision", () => {
  it("asks only with both the note's id and the revision", async () => {
    const idle: [string, string | null, string | null][] = [
      ["no id", null, "r-1"],
      ["no revision", "n-1", null],
    ];
    for (const [clause, id, revision] of idle) {
      const { result, unmount } = renderHook(
        () => useMemoryRevision(id, revision, null),
        { wrapper: wrapper(client()) },
      );
      await act(async () => {});
      expect(getMemory, clause).not.toHaveBeenCalled();
      expect(result.current.status, clause).toBe("pending");
      expect(result.current.fetchStatus, clause).toBe("idle");
      expect(result.current.isEnabled, clause).toBe(false);
      unmount();
    }

    const { result } = renderHook(() => useMemoryRevision("n-1", "r-1", null), {
      wrapper: wrapper(client()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getMemory).toHaveBeenCalledTimes(1);
    expect(vi.mocked(getMemory).mock.calls[0]?.slice(0, 3)).toEqual([
      "n-1",
      null,
      { revision: "r-1" },
    ]);
  });
});

/**
 * A note's detail is one cache entry per note and project: the detail and the
 * titles of a replacement row share it, and another project is another read.
 */
describe("a note's detail read", () => {
  it("is read once for each project that asks", async () => {
    const { result } = renderHook(
      () => [useMemoryNote("n-1", "/p1"), useMemoryNote("n-1", "/p2")],
      { wrapper: wrapper(client()) },
    );
    await waitFor(() =>
      expect(result.current.every((note) => note.isSuccess)).toBe(true),
    );
    expect(getMemory).toHaveBeenCalledTimes(2);
    expect(
      vi
        .mocked(getMemory)
        .mock.calls.map((call) => call.slice(0, 3))
        .sort((a, b) => String(a[1]).localeCompare(String(b[1]))),
    ).toEqual([
      ["n-1", "/p1", {}],
      ["n-1", "/p2", {}],
    ]);
  });

  it("is shared by the detail and the titles of one project", async () => {
    const queryClient = client();
    const { result } = renderHook(
      () => ({
        note: useMemoryNote("n-1", "/p1"),
        titles: useNoteTitles(["n-1"], "/p1"),
      }),
      { wrapper: wrapper(queryClient) },
    );
    await waitFor(() => expect(result.current.titles["n-1"]).toBe("A note"));
    expect(result.current.note.isSuccess).toBe(true);
    expect(getMemory).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(qk.memory.detail("n-1", "/p1"))).toEqual({
      id: "n-1",
      title: "A note",
    });
  });

  it("is not asked for with no note chosen", async () => {
    const { result } = renderHook(() => useMemoryNote(null, "/p1"), {
      wrapper: wrapper(client()),
    });
    await act(async () => {});
    expect(getMemory).not.toHaveBeenCalled();
    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.isEnabled).toBe(false);
  });
});
