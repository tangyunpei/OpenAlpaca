/**
 * `useServerEvent`: one subscription per set of frame types, and every frame
 * handed to the handler the latest render gave it.
 *
 * The socket is doubled at `daemonEvents.onEvent`, recording each listener and
 * each unsubscribe, so what is asserted is the subscription itself: an inline
 * arrow must neither re-subscribe on every render nor be read stale.
 */

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  daemonEvents,
  type ServerEvent,
  type ServerEventType,
} from "@/lib/events";

import { useServerEvent } from "./useDaemonEvents";

let listeners: Array<(event: ServerEvent) => void> = [];
let unsubscribed = 0;

beforeEach(() => {
  listeners = [];
  unsubscribed = 0;
  vi.spyOn(daemonEvents, "onEvent").mockImplementation((listener) => {
    listeners.push(listener);
    return () => {
      unsubscribed += 1;
      listeners = listeners.filter((entry) => entry !== listener);
    };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function agentStatus(): ServerEvent {
  return {
    type: "agent_status",
    ts: "2026-09-05T13:40:00Z",
    instance_id: "7f3a1122",
    _id: 1,
    agent_id: "agent-1",
    name: "lead",
    status: "busy",
    current_task_id: null,
    agent_instance_id: "inst-1",
    template_id: "lead_agent",
  } as ServerEvent;
}

function deliver(event: ServerEvent): void {
  act(() => {
    for (const listener of [...listeners]) listener(event);
  });
}

describe("useServerEvent", () => {
  it("hands a frame to the newest handler, never the one it subscribed with", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(
      ({ handler }) => useServerEvent(["agent_status"], handler),
      { initialProps: { handler: first } },
    );

    rerender({ handler: second });
    deliver(agentStatus());

    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
  });

  it("subscribes once across renders, anew for new types, and not after unmount", () => {
    const { rerender, unmount } = renderHook(
      ({ types, handler }) => useServerEvent(types, handler),
      {
        initialProps: {
          types: ["agent_status"] as readonly ServerEventType[],
          handler: vi.fn() as (event: ServerEvent) => void,
        },
      },
    );

    // A new inline handler (and a new, equal array) on every render.
    rerender({ types: ["agent_status"], handler: vi.fn() });
    rerender({ types: ["agent_status"], handler: vi.fn() });
    expect(daemonEvents.onEvent).toHaveBeenCalledTimes(1);
    expect(unsubscribed).toBe(0);

    rerender({ types: ["agent_status", "task_status"], handler: vi.fn() });
    expect(daemonEvents.onEvent).toHaveBeenCalledTimes(2);
    expect(unsubscribed).toBe(1);
    expect(listeners).toHaveLength(1);

    unmount();
    expect(unsubscribed).toBe(2);
    expect(listeners).toHaveLength(0);
  });
});
