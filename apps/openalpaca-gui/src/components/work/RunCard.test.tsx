import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
});

import { resetConnection } from "@/lib/connection";
import type { TaskTimeline } from "@/lib/api/tasks";
import { fixtureHost } from "@/lib/host/fixture";

import { RunCard } from "./RunCard";
import type { Run } from "./run-model";
import { useRunController } from "./useRunController";

beforeEach(() => {
  fixtureHost!.answerConnection({
    baseUrl: "http://127.0.0.1:9999",
    token: "tok en/+",
    instanceId: "7f3a1122",
  });
});

const TIMELINE: TaskTimeline = {
  task_id: "b41c8e02",
  started_at: "2026-08-31T14:22:41Z",
  now: "2026-08-31T14:32:41Z",
  completed_at: null,
  lanes: [],
};

const run = (patch: Partial<Run> = {}): Run => ({
  id: "b41c8e02",
  title: "Audit the connector surface",
  status: "running",
  meta: "11m 04s · 5/8 steps",
  started: "14:22:41",
  stamp: null,
  note: "cargo tree is waiting on you",
  laneKey: "local:gui",
  artifactCount: 0,
  artifacts: [],
  finishedAt: null,
  costUsd: null,
  subagentCount: null,
  steerable: true,
  startedElsewhere: false,
  ...patch,
});

const card = (
  patch: Partial<Run> = {},
  props: Partial<Parameters<typeof RunCard>[0]> = {},
) =>
  render(
    <RunCard
      run={run(patch)}
      timeline={TIMELINE}
      onAction={vi.fn()}
      {...props}
    />,
  );

describe("RunCard (§3.19)", () => {
  it("raises a running card and flattens a queued one", () => {
    const { container, unmount } = card({ status: "running" });
    expect(container.querySelector("article")?.className).toContain(
      "bg-raised",
    );
    unmount();

    const queued = card({ status: "queued" });
    expect(queued.container.querySelector("article")?.className).toContain(
      "bg-inactive",
    );
  });

  // On a *running* card all four are live. PAUSE-OFF: the daemon refuses
  // `pause` until a later design, so the card offers no Pause; the slot holds
  // `Start now` on a queued run and `Resume` on a paused one (§3.19).
  it("shows the four live controls, all enabled, and no Pause", () => {
    card({ status: "running" });
    expect(
      screen.queryByRole("button", { name: "Pause" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Steer" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Queue follow-up" }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Jump to chat" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
  });

  /**
   * R40 — a run the daemon would refuse a steer for (another channel's run,
   * or one with no live workflow) renders `Steer` disabled with the reason,
   * instead of a button that answers 404 the first time it is used.
   */
  it("disables Steer, with the reason, on a run it cannot steer", () => {
    card({ status: "running", steerable: false, startedElsewhere: true });
    const steer = screen.getByRole("button", { name: "Steer" });
    expect(steer).toBeDisabled();
    expect(steer.getAttribute("title")).toMatch(/another channel/i);
    // Not a missing API — it stays out of the gap footnote.
    expect(screen.queryByText(/Steer —/)).not.toBeInTheDocument();
  });

  // GAP-06 closed: the action route dispatches the queued row under its own
  // id (D5), so the control is live and has nothing to apologise for.
  it("offers a live `Start now` on a queued run", () => {
    card({ status: "queued" });
    const start = screen.getByRole("button", { name: "Start now" });
    expect(start).toBeEnabled();
    expect(start).not.toHaveAttribute("title");
  });

  it("replaces the bar with a note and a live Re-run when terminal", () => {
    card({ status: "done", note: "wrote 2 files" });
    expect(screen.getByText("wrote 2 files")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Re-run" })).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Cancel" }),
    ).not.toBeInTheDocument();
  });

  it("colours the note dot red only while this run is blocked (§4.4)", () => {
    const { container, unmount } = card(
      { status: "running" },
      { blocked: true },
    );
    expect(container.querySelector(".bg-red")).not.toBeNull();
    unmount();

    const resolved = card({ status: "running" }, { blocked: false });
    expect(resolved.container.querySelector(".bg-red")).toBeNull();
    expect(resolved.container.querySelector(".bg-green")).not.toBeNull();
  });

  /**
   * G1 — the pane read `RUNNING` for a run the daemon had stopped to ask
   * about. A red dot beside a note the model happened to write is not a
   * report; the card has to say what is wanted and from whom.
   */
  it("says what a blocked run is waiting on, and on whom", () => {
    const { unmount } = card(
      { status: "running", note: null },
      { blocked: true, blockedOn: "artifact_write" },
    );
    expect(
      screen.getByText(/Waiting on you: artifact_write/),
    ).toBeInTheDocument();
    unmount();

    // The lane knows a prompt is pending but not which tool: still said.
    const unnamed = card(
      { status: "running", note: null },
      { blocked: true, blockedOn: null },
    );
    expect(screen.getByText(/Waiting on you —/)).toBeInTheDocument();
    unnamed.unmount();

    card({ status: "running" }, { blocked: false, blockedOn: null });
    expect(screen.queryByText(/Waiting on you/)).toBeNull();
  });

  /** The tool is a third party's name: shown as the approval card shows it. */
  it("names the tool a blocked run waits on with its hidden characters shown as escapes", () => {
    card(
      { status: "running", note: null },
      { blocked: true, blockedOn: "srv\u{202E}__x\u{200B}\t" },
    );
    const line = screen.getByText(/Waiting on you:/);
    expect(line.textContent).toBe(
      "Waiting on you: srv<U+202E>__x<U+200B><U+0009> — approve or deny it in the chat.",
    );
    expect(line.querySelectorAll("[data-hidden-char]")).toHaveLength(3);
  });

  /**
   * The line shows the name alone and sends the person to the chat: when the
   * request holds hidden characters anywhere, it says how many and that the
   * card there shows them.
   */
  it("counts the whole request's hidden characters and points at its card", () => {
    const { unmount } = card(
      { status: "running", note: null },
      { blocked: true, blockedOn: "shell_execute", blockedHidden: 2 },
    );
    expect(screen.getByText(/Waiting on you:/).textContent).toBe(
      "Waiting on you: shell_execute — approve or deny it in the chat; its card shows 2 hidden characters.",
    );
    unmount();

    card(
      { status: "running", note: null },
      { blocked: true, blockedOn: "shell_execute", blockedHidden: 0 },
    );
    expect(screen.getByText(/Waiting on you:/).textContent).toBe(
      "Waiting on you: shell_execute — approve or deny it in the chat.",
    );
  });

  /** A name with no break opportunity wraps; the card clips what overflows. */
  it("wraps a tool name too long for the card instead of clipping it", () => {
    card(
      { status: "running", note: null },
      { blocked: true, blockedOn: `srv__${"x".repeat(200)}` },
    );
    expect(screen.getByText(/Waiting on you:/)).toHaveClass(
      "min-w-0",
      "wrap-anywhere",
    );
  });

  it("hides the parallel-work block on a run that is not running or paused", () => {
    card({ status: "queued" });
    expect(screen.queryByText("Parallel work")).not.toBeInTheDocument();
  });

  it("lists the files the outcome reported and names the missing API", () => {
    card(
      {
        artifactCount: 2,
        artifacts: [
          { id: null, name: "findings.md", kind: "md", stamp: "14:31" },
          { id: null, name: "audit.csv", kind: "table", stamp: null },
        ],
      },
      { filesNote: "Artifact API not yet available" },
    );
    expect(screen.getByText("Files · 2")).toBeInTheDocument();
    expect(screen.getByText("findings.md")).toBeInTheDocument();
    expect(
      screen.getByText("Artifact API not yet available"),
    ).toBeInTheDocument();
  });

  it("does not make a file row clickable when it has no id", () => {
    card({
      artifactCount: 1,
      artifacts: [{ id: null, name: "findings.md", kind: "md", stamp: null }],
    });
    expect(
      screen.queryByRole("button", { name: /findings\.md/ }),
    ).not.toBeInTheDocument();
  });

  it("reports the action and the run it belongs to", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    card({ status: "running" }, { onAction });
    await user.click(screen.getByRole("button", { name: "Steer" }));
    expect(onAction).toHaveBeenCalledWith(
      "steer",
      expect.objectContaining({ id: "b41c8e02" }),
    );
  });
});

/**
 * `Re-run` is the only live control on a terminal card, and it is a *launch*:
 * every extra click is a real `POST /v1/tasks/{id}/rerun` → a real `201` → a
 * real lead agent and real spend. `rerun` has no server-side idempotency (nor
 * should it — two re-runs of one goal is a legitimate request), so the in-flight
 * guard has to be the button.
 */
describe("RunCard — Re-run in flight", () => {
  it("disables Re-run while the controller says this run is busy", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    card({ status: "done" }, { onAction, busy: "rerun" });

    const button = screen.getByRole("button", { name: "Re-run" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onAction).not.toHaveBeenCalled();
  });

  it("does not POST twice when the user double-clicks", async () => {
    const user = userEvent.setup();
    resetConnection();
    const deferred: { settle: () => void } = { settle: () => {} };
    const inFlight = new Promise<void>((resolve) => {
      deferred.settle = resolve;
    });
    const fetchMock = vi.fn(async () => {
      await inFlight;
      return new Response(
        JSON.stringify({
          task_id: "task-2",
          source_task_id: "b41c8e02",
          title: "Audit the connector surface",
          status: "queued",
        }),
        { status: 201 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    // The real wiring: the controller owns `busy`, the card renders it.
    function Wired() {
      const controller = useRunController();
      const r = run({ status: "done" });
      return (
        <RunCard
          run={r}
          timeline={TIMELINE}
          busy={controller.busyFor(r.id)}
          onAction={controller.perform}
        />
      );
    }
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <Wired />
      </QueryClientProvider>,
    );

    const button = screen.getByRole("button", { name: "Re-run" });
    await user.click(button);
    await user.click(button);

    expect(button).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    deferred.settle();
  });
});
