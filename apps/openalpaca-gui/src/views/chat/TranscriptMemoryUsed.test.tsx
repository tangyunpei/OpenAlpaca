/**
 * A chat turn's "notes used in this answer" are named by reading each note
 * under this window's project: the project decides whether a project note is
 * visible, so another project's cache entry is never the one read.
 *
 * The HTTP function is replaced by a partial module mock, the form
 * `useMemories.test.tsx` uses, so no connection is read.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getMemory } from "@/lib/api/memories";
import { qk } from "@/lib/query-keys";
import { useProjectStore } from "@/stores/project";

import { TranscriptMemoryUsed } from "./TranscriptMemoryUsed";

vi.mock("@/lib/api/memories", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/memories")>()),
  getMemory: vi.fn(async (id: string, workspacePath: string | null) => ({
    id,
    title: `Read under ${workspacePath ?? "no project"}`,
  })),
}));

const NOTE = "55e811b6-3220-4758-a47b-034bd1023f38";

beforeEach(() => {
  vi.mocked(getMemory).mockClear();
  useProjectStore.setState({ path: null });
});

describe("the notes an answer used", () => {
  it("are read under the window's project", async () => {
    useProjectStore.setState({ path: "/p1" });
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    // Another project's entry for the same note: never the one shown.
    queryClient.setQueryData(qk.memory.detail(NOTE, null), {
      id: NOTE,
      title: "From no project",
    });

    render(
      <QueryClientProvider client={queryClient}>
        <TranscriptMemoryUsed
          items={[{ id: NOTE, revision: "a".repeat(64), reason: "recall" }]}
        />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole("button", { name: "Read under /p1" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(getMemory).toHaveBeenCalledTimes(1));
    expect(vi.mocked(getMemory).mock.calls[0]?.slice(0, 3)).toEqual([
      NOTE,
      "/p1",
      {},
    ]);
    expect(screen.queryByText(/From no project/)).toBeNull();
  });
});
