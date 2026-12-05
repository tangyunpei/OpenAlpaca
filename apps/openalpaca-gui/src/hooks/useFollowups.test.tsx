/**
 * `useFollowups` asks the daemon for a lane's queue only with a lane key:
 * no key and an empty one each keep the query idle.
 *
 * The HTTP function is replaced by a partial module mock, the form
 * `useWorkspaces.test.tsx` uses, so no connection is read.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listFollowups } from "@/lib/api/followups";

import { useFollowups } from "./useFollowups";

vi.mock("@/lib/api/followups", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/followups")>()),
  listFollowups: vi.fn(async () => []),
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
  vi.mocked(listFollowups).mockClear();
});

describe("useFollowups", () => {
  it("asks only with a lane key that is not empty", async () => {
    const idle: [string, string | null][] = [
      ["no lane key", null],
      ["an empty lane key", ""],
    ];
    for (const [clause, laneKey] of idle) {
      const { result, unmount } = renderHook(() => useFollowups(laneKey), {
        wrapper: wrapper(client()),
      });
      await act(async () => {});
      expect(listFollowups, clause).not.toHaveBeenCalled();
      expect(result.current.status, clause).toBe("pending");
      expect(result.current.fetchStatus, clause).toBe("idle");
      expect(result.current.isEnabled, clause).toBe(false);
      unmount();
    }

    const { result } = renderHook(() => useFollowups("owner:gui"), {
      wrapper: wrapper(client()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(listFollowups).toHaveBeenCalledTimes(1);
    expect(vi.mocked(listFollowups).mock.calls[0]?.[0]).toBe("owner:gui");
  });
});
