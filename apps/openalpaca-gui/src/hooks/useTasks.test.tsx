/**
 * `useTaskTimeline` asks the daemon for a run's lanes only with a run id:
 * no id and an empty one each keep the query idle.
 *
 * The HTTP function is replaced by a partial module mock, the form
 * `useWorkspaces.test.tsx` uses, so no connection is read.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getTaskTimeline } from "@/lib/api/tasks";

import { useTaskTimeline } from "./useTasks";

vi.mock("@/lib/api/tasks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/tasks")>()),
  getTaskTimeline: vi.fn(async (id: string) => ({ task_id: id, lanes: [] })),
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
  vi.mocked(getTaskTimeline).mockClear();
});

describe("useTaskTimeline", () => {
  it("asks only with a run id that is not empty", async () => {
    const idle: [string, string | null][] = [
      ["no id", null],
      ["an empty id", ""],
    ];
    for (const [clause, id] of idle) {
      const { result, unmount } = renderHook(() => useTaskTimeline(id), {
        wrapper: wrapper(client()),
      });
      await act(async () => {});
      expect(getTaskTimeline, clause).not.toHaveBeenCalled();
      expect(result.current.status, clause).toBe("pending");
      expect(result.current.fetchStatus, clause).toBe("idle");
      expect(result.current.isEnabled, clause).toBe(false);
      unmount();
    }

    const { result } = renderHook(() => useTaskTimeline("t-1"), {
      wrapper: wrapper(client()),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getTaskTimeline).toHaveBeenCalledTimes(1);
    expect(vi.mocked(getTaskTimeline).mock.calls[0]?.[0]).toBe("t-1");
  });
});
