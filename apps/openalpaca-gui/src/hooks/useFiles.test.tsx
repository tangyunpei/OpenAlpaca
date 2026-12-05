/**
 * `useFileMetadata` asks the daemon only for a file it has an id for: with
 * no id it never fetches, not on mount and not on a manual refetch, and the
 * refetch ends in the query's error state instead of asking for `null`.
 *
 * The HTTP function is replaced by a partial module mock, the form
 * `useWorkspaces.test.tsx` uses, so no connection is read.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getFileMetadata } from "@/lib/api/files";

import { useFileMetadata } from "./useFiles";

vi.mock("@/lib/api/files", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/files")>()),
  getFileMetadata: vi.fn(async (id: string) => ({ id })),
}));

/** A client of its own per test, with no retry: a failed read ends at once. */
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
  vi.mocked(getFileMetadata).mockClear();
});

describe("useFileMetadata", () => {
  it("fetches only with an id", async () => {
    const none = renderHook(() => useFileMetadata(null), {
      wrapper: wrapper(client()),
    });
    await act(async () => {});
    expect(getFileMetadata).not.toHaveBeenCalled();
    expect(none.result.current.status).toBe("pending");
    expect(none.result.current.fetchStatus).toBe("idle");
    expect(none.result.current.isEnabled).toBe(false);
    none.unmount();

    const one = renderHook(() => useFileMetadata("f-1"), {
      wrapper: wrapper(client()),
    });
    await waitFor(() => expect(one.result.current.isSuccess).toBe(true));
    expect(getFileMetadata).toHaveBeenCalledTimes(1);
    expect(vi.mocked(getFileMetadata).mock.calls[0]?.[0]).toBe("f-1");
  });

  it("a manual refetch with no id never asks the daemon and ends in the error state", async () => {
    // Only to keep the library's development-build log out of the output.
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { result } = renderHook(() => useFileMetadata(null), {
        wrapper: wrapper(client()),
      });
      const refetched = await act(() => result.current.refetch());
      expect(getFileMetadata).not.toHaveBeenCalled();
      expect(refetched.isError).toBe(true);
      expect(refetched.status).toBe("error");
    } finally {
      quiet.mockRestore();
    }
  });
});
