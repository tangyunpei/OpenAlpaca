/**
 * A saved `USER.md` goes straight into the cache under the revision the daemon
 * answered, so the next save is an edit of what was written, not of the old
 * revision.
 *
 * The HTTP function is replaced by a partial module mock, the form
 * `useWorkspaces.test.tsx` uses, so no connection is read.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { qk } from "@/lib/query-keys";

import { useSavePersonaUser } from "./usePersona";

vi.mock("@/lib/api/persona", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/persona")>()),
  putPersonaUser: vi.fn(async () => ({ etag: "e2" })),
}));

function wrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("useSavePersonaUser", () => {
  it("puts what was saved in the cache under the daemon's revision", async () => {
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    client.setQueryData(qk.persona.user(), { content: "# Old", etag: "e1" });
    const { result } = renderHook(() => useSavePersonaUser(), {
      wrapper: wrapper(client),
    });

    result.current.mutate({ content: "# New", etag: "e1" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(qk.persona.user())).toEqual({
      content: "# New",
      etag: "e2",
    });
  });
});
