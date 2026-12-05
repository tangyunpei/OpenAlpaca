/**
 * `useChatStream`'s WebSocket filter: which prompts on the daemon-wide socket
 * become cards on this stream.
 *
 * The socket is doubled at `daemonEvents.onEvent`. The subscription is opened
 * once, so the filter has to read the caller's newest predicate — a stale one
 * would decide which cards appear by what the lane was when the hook mounted.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearConfirmationsOver } from "@/lib/confirmations-over";
import { daemonEvents, type ServerEvent } from "@/lib/events";

import { useChatStream, type ChatStreamOptions } from "./useChat";

let listeners: Array<(event: ServerEvent) => void> = [];

beforeEach(() => {
  listeners = [];
  clearConfirmationsOver();
  vi.spyOn(daemonEvents, "onEvent").mockImplementation((listener) => {
    listeners.push(listener);
    return () => {
      listeners = listeners.filter((entry) => entry !== listener);
    };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** One query client for the life of a test's hook. */
function queryWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

const PROMPT = {
  type: "tool_confirmation_requested",
  ts: "2026-09-05T13:40:00Z",
  instance_id: "7f3a1122",
  _id: 1,
  request_id: "req-1",
  agent_id: "agent-1",
  tool_name: "file_write",
  tool_arguments: { path: "notes.md" },
  stream_id: null,
  lane_key: "user:gui",
  task_id: null,
} as ServerEvent;

describe("useChatStream — the WebSocket filter", () => {
  it("asks the newest `accepts`, with no stream yet, and its verdict decides the card", () => {
    const mounted = vi.fn(() => false);
    const newest = vi.fn(() => true);
    const { result, rerender } = renderHook(
      ({ accepts }: { accepts: ChatStreamOptions["accepts"] }) =>
        useChatStream({ accepts }),
      { wrapper: queryWrapper(), initialProps: { accepts: mounted } },
    );

    rerender({ accepts: newest });
    act(() => {
      for (const listener of [...listeners]) listener(PROMPT);
    });

    expect(newest).toHaveBeenCalledWith(PROMPT, null);
    expect(mounted).not.toHaveBeenCalled();
    expect(
      result.current.state.pendingConfirmations.map((card) => card.request_id),
    ).toEqual(["req-1"]);
    expect(daemonEvents.onEvent).toHaveBeenCalledTimes(1);
  });
});
