/**
 * An image's content URL carries the token in its query, so a view that drew
 * one is drawn again when the connection is read again (TOKEN-REREAD,
 * `tasks/pending-decisions.md` §1 _Rev 93_ (b)): the `<img>` then loads with
 * the token the daemon honours now, and `ImagePreview` gives the new URL its
 * own attempt even after the old one failed.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getArtifactDiff, getArtifactText } from "@/lib/api/artifacts";
import {
  bootstrapConnection,
  refreshConnection,
  resetConnection,
} from "@/lib/connection";
import { fixtureHost } from "@/lib/host/fixture";

import {
  useArtifactContentUrl,
  useArtifactDiff,
  useArtifactText,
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
