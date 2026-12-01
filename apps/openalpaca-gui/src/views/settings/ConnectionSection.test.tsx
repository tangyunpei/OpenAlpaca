/**
 * `StorageCard` — the Settings → Connection Storage card (T44 fix round 1).
 *
 * Tested directly rather than through the whole `ConnectionSection`: it takes
 * a plain `DaemonStatus | undefined` prop, so no daemon-connection or
 * usage/tasks hooks need mocking to exercise its rendering.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DaemonStatus, SessionSweep } from "@/lib/api/types";
import {
  ensureConnection,
  refreshConnection,
  resetConnection,
} from "@/lib/connection";
import { fixtureHost } from "@/lib/host/fixture";
import { PROJECT_STORAGE_KEY, useProjectStore } from "@/stores/project";
import { scopedKey, useStoreScope } from "@/stores/store-scope";
import { useUiStore } from "@/stores/ui";

import daemonPaths from "@/lib/daemon-path.json";

import {
  ConnectionSection,
  DAEMON_LOG_LINES,
  StorageCard,
  daemonPathNote,
  homeStoreLabel,
  projectCardRoot,
  statusTitle,
} from "./ConnectionSection";

/**
 * The Today card reads `GET /v1/usage/summary` (GAP-08c, T50). Every hook it
 * needs is mocked so the card renders against a known payload; `StorageCard`
 * below takes a plain prop and is unaffected by any of this.
 */
const summary = vi.hoisted(() => ({
  data: {
    date: "2026-09-08",
    total_usd: 0.0184,
    by_provider: [
      { provider: "anthropic", usd: 0.0184, calls: 12, tokens: 41_000 },
    ],
    caps: { workflow_max_cost_usd: 5.0, agent_max_cost_usd: 1.0 },
  } as unknown,
}));

vi.mock("@/hooks/useUsage", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/hooks/useUsage")>()),
  useUsageSummary: () => ({
    data: summary.data,
    isPending: false,
    error: null,
  }),
}));

/**
 * `Use` (storage design §9) asks `POST /v1/workspaces`. `choose.answer` is
 * what the daemon answers and `choose.refusal` what it refuses with; the
 * mutation is a spy, so a test sees what was sent.
 */
const choose = vi.hoisted(() => {
  const state = {
    answer: null as {
      id: string;
      root: string;
      name: string;
      missing: boolean;
    } | null,
    refusal: null as Error | null,
  };
  const mutate = vi.fn(
    (
      _path: string,
      options?: {
        onSuccess?: (project: NonNullable<typeof state.answer>) => void;
        onError?: (error: Error) => void;
      },
    ) => {
      if (state.refusal !== null) options?.onError?.(state.refusal);
      else if (state.answer !== null) options?.onSuccess?.(state.answer);
    },
  );
  return Object.assign(state, { mutate });
});

/**
 * The Projects list under the card has its own tests (ProjectsCard.test.tsx).
 * Here `projects.list` is empty unless a test fills it, so the flows behind
 * its buttons mount only where a test opens one: `repoint` and `remove` are
 * the writes' answers (`mutateAsync`), and `plan` is the delete's dry run.
 */
const projects = vi.hoisted(() => ({
  list: [] as Array<{
    id: string;
    root: string;
    name: string;
    missing: boolean;
  }>,
  plan: undefined as unknown,
  repoint: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/hooks/useWorkspaces", () => ({
  useChooseProject: () => ({ mutate: choose.mutate, isPending: false }),
  useProjects: () => ({ data: projects.list, isPending: false, error: null }),
  useWorkspace: () => ({
    data: undefined,
    isPending: true,
    error: null,
    refetch: vi.fn(),
  }),
  useRepointProject: () => ({
    mutate: vi.fn(),
    mutateAsync: projects.repoint,
    isPending: false,
  }),
  useDeleteProjectData: () => ({
    mutate: vi.fn(),
    mutateAsync: projects.remove,
    isPending: false,
    data: projects.plan,
    error: null,
  }),
}));

/** What `GET /v1/status` has answered, per test. */
const daemon = vi.hoisted(() => ({ data: undefined as unknown }));

/** The window's own view of the connection, mutable per test. */
const link = vi.hoisted(() => ({
  /** The connection's `daemonPath` (Q21), `null` for none. */
  daemonPath: null as {
    source: "login-shell" | "login-shell-noninteractive" | "fallback-list";
    captureMs: number;
    reason: string | null;
    passedKeys: string[];
  } | null,
  connected: true,
  /** The socket's state when it is not the one `connected` implies (Q04). */
  socket: null as "starting" | "mismatch" | null,
  /** The shell's note on the daemon (Q04), `null` for none. */
  note: null as string | null,
  lastError: null as string | null,
  stopIntent: null as "stopped_here" | "stopped_elsewhere" | null,
  stopPhase: null as
    | "stopping"
    | "stopped"
    | "still_alive"
    | "lock_still_held"
    | "unconfirmed"
    | null,
  start: vi.fn(),
  reconnect: vi.fn(),
  refetch: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/hooks/useConnection", () => ({
  useConnectionStatus: () => ({
    info:
      link.daemonPath === null
        ? null
        : {
            baseUrl: "http://127.0.0.1:51823",
            token: "t",
            instanceId: "7f3a",
            daemonPath: link.daemonPath,
          },
    health: undefined,
    socket: link.socket ?? (link.connected ? "connected" : "error"),
    connected: link.connected,
    note: link.note,
    instanceChip: "7f3a",
    endpoint: "127.0.0.1:51823",
    lastError: link.lastError,
    stopIntent: link.stopIntent,
    stoppedAt: link.stopIntent === null ? null : Date.now(),
    stopPhase: link.stopPhase,
    reconnect: link.reconnect,
    start: link.start,
  }),
  useDaemonStatus: () => ({
    data: daemon.data,
    isPending: false,
    error: null,
    refetch: link.refetch,
  }),
}));

/** Connectors, read only by the stop dialog (T32's silence line). */
const connectorRows = vi.hoisted(() => ({ data: [] as unknown[] }));
vi.mock("@/hooks/useConnectors", () => ({
  useConnectors: () => ({
    data: connectorRows.data,
    isPending: false,
    error: null,
  }),
}));

/** The stop itself — the flow's own tests are `lib/daemon-control.test.ts`. */
const control = vi.hoisted(() => ({ stop: vi.fn() }));
vi.mock("@/lib/daemon-control", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/daemon-control")>()),
  stopDaemon: control.stop,
}));

/** The shell's `read_daemon_log_tail`, as the section reaches it. */
const shellLog = vi.hoisted(() => ({ read: vi.fn() }));

vi.mock("@/lib/connection", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/connection")>()),
  readDaemonLogTail: shellLog.read,
}));

afterEach(() => {
  link.daemonPath = null;
  link.connected = true;
  link.socket = null;
  link.note = null;
  link.lastError = null;
  link.stopIntent = null;
  link.stopPhase = null;
  link.start.mockReset();
  link.reconnect.mockReset();
  link.refetch.mockReset();
  link.refetch.mockImplementation(() => Promise.resolve());
  control.stop.mockReset();
  connectorRows.data = [];
  shellLog.read.mockReset();
  daemon.data = undefined;
  choose.answer = null;
  choose.refusal = null;
  choose.mutate.mockClear();
  projects.list = [];
  projects.plan = undefined;
  projects.repoint.mockReset();
  projects.remove.mockReset();
  useProjectStore.setState({ path: null, id: null });
});

vi.mock("@/hooks/useTasks", () => ({
  useTasks: () => ({
    data: [
      { id: "a", created_at: "2026-09-08T09:00:00Z" },
      { id: "b", created_at: "2026-09-08T23:59:00Z" },
      { id: "c", created_at: "2026-09-07T22:00:00Z" },
    ],
    isPending: false,
    error: null,
  }),
}));

function sweep(overrides: Partial<SessionSweep>): SessionSweep {
  return {
    sessions_visited: 12,
    sessions_evicted: 3,
    files_removed: 7,
    bytes_freed: 4_096,
    bytes_before: 9_000,
    bytes_after: 4_904,
    over_cap_after: false,
    index_rows_cleared: 2,
    ...overrides,
  };
}

function status(overrides: Partial<DaemonStatus> = {}): DaemonStatus {
  return {
    home_root: "/home/.openalpaca",
    state_dir: "/home/.openalpaca/state",
    db_path: "/home/.openalpaca/state/openalpaca.db",
    project_root: null,
    started_at: "2026-09-04T00:00:00Z",
    uptime_secs: 10,
    schema_version: 39,
    log_path: null,
    upload_bytes: 0,
    produced_bytes: 0,
    retention: {
      log_max_session_bytes: 256 * 1024 * 1024,
      log_max_total_bytes: 2 * 1024 * 1024 * 1024,
      log_retention_days: 0,
    },
    sessions: { last_sweep: null, dropped_records: 0 },
    routing: { resume_enabled: false },
    ...overrides,
  };
}

describe("StorageCard", () => {
  // Important #1 (T44 fix round 1): the "raise it" advice must name the cap
  // it means — the `retention` block's own `log_max_total_bytes` — not send
  // the owner off with a bare config key and no number to act on.
  it("names the total cap beside the still-over-cap note when nothing was evicted", () => {
    render(
      <StorageCard
        status={status({
          sessions: {
            last_sweep: sweep({ files_removed: 0, over_cap_after: true }),
            dropped_records: 0,
          },
        })}
      />,
    );

    expect(screen.getByText(/2048\.0 MB cap/)).toBeInTheDocument();
    // Minor #3, fixed in the same line: no literal backticks reach the screen.
    expect(screen.queryByText(/`log_max_total_bytes`/)).toBeNull();
  });

  it("names the total cap in the sweep line when eviction still left it over cap", () => {
    render(
      <StorageCard
        status={status({
          sessions: {
            last_sweep: sweep({ files_removed: 7, over_cap_after: true }),
            dropped_records: 0,
          },
        })}
      />,
    );

    expect(
      screen.getByText(/still over the 2048\.0 MB cap/),
    ).toBeInTheDocument();
  });

  it("says nothing about the cap once the sweep brought it back under", () => {
    render(
      <StorageCard
        status={status({
          sessions: {
            last_sweep: sweep({ files_removed: 7, over_cap_after: false }),
            dropped_records: 0,
          },
        })}
      />,
    );

    expect(screen.queryByText(/cap/)).toBeNull();
  });

  it("renders nothing about the sweep before the daemon has answered", () => {
    render(<StorageCard status={undefined} />);

    expect(screen.queryByText(/cap/)).toBeNull();
    expect(screen.getAllByText("—")).toHaveLength(2);
  });
});

describe("the Today card (GAP-08c, T50)", () => {
  /**
   * Spend, tokens and runs are all the daemon's own UTC day — the one `date`
   * names. The client's local date is not consulted anywhere, which is the
   * point: the two disagree for up to twelve hours.
   */
  it("reports spend, tokens and runs for the UTC day the daemon named", () => {
    render(<ConnectionSection />);

    expect(screen.getByText("$0.0184")).toBeInTheDocument();
    expect(screen.getByText("41k")).toBeInTheDocument();
    // Two of the three runs fall on 2026-09-08 UTC.
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  /**
   * N4 on screen: the panel names the two caps that exist instead of implying
   * a daily budget that does not. The design's progress bar has no
   * denominator to draw against, and the copy says why.
   */
  it("names the per-workflow and per-turn caps, never a daily one", () => {
    render(<ConnectionSection />);

    const note = screen.getByText(/not capped daily/);
    expect(note).toHaveTextContent("$5.00 per workflow");
    expect(note).toHaveTextContent("$1.00 per agent turn");
    expect(note.textContent ?? "").not.toMatch(/budget/i);
  });

  /** With no summary yet, the card shows dashes rather than zeroes. */
  it("shows no figures at all until the summary arrives", () => {
    summary.data = undefined;
    try {
      render(<ConnectionSection />);
      expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(3);
    } finally {
      summary.data = {
        date: "2026-09-08",
        total_usd: 0.0184,
        by_provider: [
          { provider: "anthropic", usd: 0.0184, calls: 12, tokens: 41_000 },
        ],
        caps: { workflow_max_cost_usd: 5.0, agent_max_cost_usd: 1.0 },
      };
    }
  });
});

/**
 * G7 — the card printed the literal `~/.openalpaca` as where a project-less
 * run's files go. `OPENALPACA_HOME_STORE` moves that root, and the daemon
 * reports where it really is (`GET /v1/status`'s `home_root`), so printing the
 * default was a confident answer to a question this side cannot answer.
 */
describe("where a project-less run's files go (G7)", () => {
  it("names the daemon's own root, and stays generic until it has said", () => {
    expect(homeStoreLabel("/Volumes/work/store")).toBe(
      "the home store (/Volumes/work/store)",
    );
    expect(homeStoreLabel(null)).toBe("the home store");
    expect(homeStoreLabel("  ")).toBe("the home store");
  });

  it("prints the overridden root in the project card", () => {
    daemon.data = status({ home_root: "/Volumes/work/store" });
    render(<ConnectionSection />);

    expect(
      screen.getByText(/files go to the home store \(\/Volumes\/work\/store\)/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/~\/\.openalpaca/)).toBeNull();
    daemon.data = undefined;
  });
});

/**
 * Where the `PATH` of a daemon this app spawned came from (Q21): the shell's
 * `daemonPath`, its source and the capture's duration, never the `PATH`.
 */
describe("the daemon's PATH (Q21)", () => {
  it("says the login shell's, with the capture's duration", () => {
    link.daemonPath = {
      source: "login-shell",
      captureMs: 212,
      reason: null,
      passedKeys: [],
    };
    render(<ConnectionSection />);

    expect(
      screen.getByText(
        "This daemon's PATH is your login shell's, read when the app started (212 ms).",
      ),
    ).toBeTruthy();
  });

  it("says the fallback list and why, with the capture's duration", () => {
    link.daemonPath = {
      source: "fallback-list",
      captureMs: 3001,
      reason: "the login shell did not finish within 3000 ms",
      passedKeys: [],
    };
    render(<ConnectionSection />);

    expect(
      screen.getByText(
        "This daemon's PATH is the app's fallback list: the login shell did not finish within 3000 ms (3001 ms).",
      ),
    ).toBeTruthy();
  });

  it("says the login shell's read again without -i, and why (CAPTURE-RETRY)", () => {
    link.daemonPath = {
      source: "login-shell-noninteractive",
      captureMs: 1840,
      reason: null,
      passedKeys: ["AWS_PROFILE"],
    };
    render(<ConnectionSection />);

    expect(
      screen.getByText(
        "This daemon's PATH is your login shell's without its interactive startup files (such as ~/.zshrc), read when the app started (1840 ms): run interactively, your shell ended before it printed its environment. Also passed from your login shell, as daemon.toml's [daemon.env] passthrough_keys lists: AWS_PROFILE.",
      ),
    ).toBeTruthy();
  });

  it("names the keys passed beside it, never their values (N-DAEMON-2)", () => {
    link.daemonPath = {
      source: "login-shell",
      captureMs: 212,
      reason: null,
      passedKeys: ["AWS_PROFILE"],
    };
    render(<ConnectionSection />);

    expect(
      screen.getByText(
        "This daemon's PATH is your login shell's, read when the app started (212 ms). Also passed from your login shell, as daemon.toml's [daemon.env] passthrough_keys lists: AWS_PROFILE.",
      ),
    ).toBeTruthy();
  });

  it("says nothing for a daemon this app did not spawn, or while stopped", () => {
    render(<ConnectionSection />);
    expect(screen.queryByText(/This daemon's PATH/)).toBeNull();

    link.daemonPath = {
      source: "login-shell",
      captureMs: 212,
      reason: null,
      passedKeys: [],
    };
    link.stopIntent = "stopped_here";
    link.stopPhase = "stopped";
    render(<ConnectionSection />);
    expect(screen.queryByText(/This daemon's PATH/)).toBeNull();
  });

  it("words each row of the shell's table", () => {
    expect(daemonPathNote(daemonPaths.login_shell as never)).toBe(
      "This daemon's PATH is your login shell's, read when the app started (212 ms).",
    );
    expect(daemonPathNote(daemonPaths.login_shell_with_keys as never)).toBe(
      "This daemon's PATH is your login shell's, read when the app started (212 ms). Also passed from your login shell, as daemon.toml's [daemon.env] passthrough_keys lists: AWS_PROFILE, KUBECONFIG.",
    );
    expect(
      daemonPathNote(daemonPaths.login_shell_noninteractive as never),
    ).toBe(
      "This daemon's PATH is your login shell's without its interactive startup files (such as ~/.zshrc), read when the app started (1840 ms): run interactively, your shell ended before it printed its environment.",
    );
    expect(daemonPathNote(daemonPaths.fallback_list as never)).toBe(
      "This daemon's PATH is the app's fallback list: the login shell did not finish within 3000 ms (3000 ms).",
    );
  });
});

/**
 * A daemon that would not start used to say nothing: the sidecar's output
 * went to `/dev/null`, and the one string that reached the window was "did
 * not become ready within timeout". The shell's rejection now ends with the
 * daemon's own log lines, and the panel shows them exactly as written.
 */
describe("why the daemon would not start", () => {
  const refusal =
    "The daemon did not start within 5 seconds. Its log (/s/state/logs/daemon.log) ends with:\n" +
    "\n" +
    "2026-09-22T10:00:00Z ERROR openalpacad: FATAL: an older OpenAlpaca install's data is still on this machine, and this build\n" +
    "does not move it for you.\n" +
    "\n" +
    "  Older install:  /old";

  it("renders the shell's reason verbatim, line breaks and all, while unreachable", () => {
    link.connected = false;
    link.lastError = refusal;
    render(<ConnectionSection />);

    const block = screen.getByLabelText("Why the daemon is unreachable");
    expect(block.tagName).toBe("PRE");
    expect(block.textContent).toBe(refusal);
  });

  it("shows no reason once the window is connected, even if one was recorded", () => {
    link.connected = true;
    link.lastError = refusal;
    render(<ConnectionSection />);

    expect(screen.queryByLabelText("Why the daemon is unreachable")).toBeNull();
  });

  it("shows nothing when unreachable with no reason recorded", () => {
    link.connected = false;
    link.lastError = null;
    render(<ConnectionSection />);

    expect(screen.queryByLabelText("Why the daemon is unreachable")).toBeNull();
  });
});

/**
 * Q04: a daemon still starting is a wait the card names, a daemon this app
 * cannot use is named with the shell's sentence and its remedy, and a daemon
 * of another version is used with the shell's note.
 */
describe("the daemon compatibility contract (Q04)", () => {
  it("titles the card while the daemon is starting, with the shell's sentence", () => {
    link.connected = false;
    link.socket = "starting";
    link.lastError =
      "The daemon (pid 4242) is starting: it has written its discovery file but does not answer yet. Waiting for it, up to 45 seconds.";
    render(<ConnectionSection />);
    expect(screen.getByText("Daemon is starting")).toBeTruthy();
    expect(
      screen.getByLabelText("Why the daemon is unreachable").textContent,
    ).toBe(link.lastError);
  });

  it("titles the card on a mismatch, with the shell's sentence and remedy", () => {
    link.connected = false;
    link.socket = "mismatch";
    link.lastError =
      "The daemon running (pid 4242, version 0.2.0, protocol 2) is not one this app can use: the app speaks protocol 1. Nothing was stopped or started. Update the app to one that speaks protocol 2, or stop that daemon with `openalpaca daemon stop` and press Reconnect in Settings → Connection to start this app's own.";
    render(<ConnectionSection />);
    expect(screen.getByText("Daemon version mismatch")).toBeTruthy();
    expect(
      screen.getByLabelText("Why the daemon is unreachable").textContent,
    ).toBe(link.lastError);
    expect(screen.getByRole("button", { name: "Reconnect" })).toBeTruthy();
  });

  it("shows the shell's note on a daemon it uses, and none while stopped", () => {
    link.note =
      "This daemon is version 0.1.0 and this app is 0.2.0; they speak the same protocol, so the app uses it. To run this app's own version, use Stop daemon…, then Start daemon.";
    render(<ConnectionSection />);
    expect(screen.getByText(link.note)).toBeTruthy();

    cleanup();
    link.stopIntent = "stopped_here";
    link.stopPhase = "stopped";
    render(<ConnectionSection />);
    expect(screen.queryByText(link.note)).toBeNull();
  });

  it("words the title from the socket's Q04 states, never over a stop", () => {
    expect(statusTitle(null, false, null, "starting")).toBe(
      "Daemon is starting",
    );
    expect(statusTitle(null, false, null, "mismatch")).toBe(
      "Daemon version mismatch",
    );
    expect(statusTitle(null, false, null, "error")).toBe("Daemon unreachable");
    expect(statusTitle("stopped_here", false, "stopped", "starting")).toBe(
      "Daemon stopped",
    );
  });
});

describe("Show daemon log", () => {
  it("reads the last 200 lines through the shell and shows them as written", async () => {
    const user = userEvent.setup();
    shellLog.read.mockResolvedValue("line one\n\n  indented line two");
    render(<ConnectionSection />);

    await user.click(screen.getByRole("button", { name: "Show daemon log" }));

    expect(shellLog.read).toHaveBeenCalledWith(DAEMON_LOG_LINES);
    expect(DAEMON_LOG_LINES).toBe(200);
    const block = await screen.findByLabelText("Daemon log");
    expect(block.textContent).toBe("line one\n\n  indented line two");
    expect(
      screen.getByRole("button", { name: "Hide daemon log" }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("reads again on Refresh, and never before it is opened", async () => {
    const user = userEvent.setup();
    shellLog.read.mockResolvedValue("first");
    render(<ConnectionSection />);
    expect(shellLog.read).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Show daemon log" }));
    await screen.findByText("first");
    shellLog.read.mockResolvedValue("second");
    await user.click(screen.getByRole("button", { name: "Refresh" }));

    expect(await screen.findByText("second")).toBeInTheDocument();
    expect(shellLog.read).toHaveBeenCalledTimes(2);
  });

  it("says the log is empty rather than drawing an empty block", async () => {
    const user = userEvent.setup();
    shellLog.read.mockResolvedValue("");
    render(<ConnectionSection />);

    await user.click(screen.getByRole("button", { name: "Show daemon log" }));

    expect(
      await screen.findByText("The daemon log is empty."),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Daemon log")).toBeNull();
  });

  it("says why when the shell cannot read it", async () => {
    const user = userEvent.setup();
    shellLog.read.mockRejectedValue(new Error("permission denied"));
    render(<ConnectionSection />);

    await user.click(screen.getByRole("button", { name: "Show daemon log" }));

    expect(
      await screen.findByText(
        "Could not read the daemon log: permission denied",
      ),
    ).toBeInTheDocument();
  });
});

/**
 * T30: both launchers write `daemon.log` now, so a `null` log path means a
 * daemon started by hand — the note used to blame "a daemon the app launched
 * itself", which is exactly the one that has a log now.
 */
describe("a daemon with no log of its own (T30)", () => {
  it("says it was started by hand, not that the app launched it", () => {
    daemon.data = status({ log_path: null });
    render(<ConnectionSection />);

    const note = screen.getByText(/no daemon\.log/i);
    expect(note).toHaveTextContent("started by hand");
    expect(note.textContent ?? "").not.toMatch(/launched itself/);
  });
});

describe("Stop daemon (§5.5)", () => {
  it("opens the confirmation and sends nothing until it is confirmed", async () => {
    const user = userEvent.setup();
    control.stop.mockResolvedValue({ kind: "stopped" });
    daemon.data = status({
      busy: {
        running_tasks: 1,
        pending_confirmations: 0,
        connected_clients: 2,
      },
    });
    render(<ConnectionSection />);

    await user.click(screen.getByRole("button", { name: "Stop daemon…" }));

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(
      "Right now: 1 workflow running · 2 windows connected.",
    );
    // The busy count is re-read on open, and nothing is stopped by opening.
    expect(link.refetch).toHaveBeenCalledTimes(1);
    expect(control.stop).not.toHaveBeenCalled();

    const stop = await screen.findByRole("button", { name: "Stop daemon" });
    await vi.waitFor(() => expect(stop).toBeEnabled());
    await user.click(stop);

    expect(control.stop).toHaveBeenCalledTimes(1);
    await vi.waitFor(() =>
      expect(useUiStore.getState().toast).toBe("Daemon stopped."),
    );
  });

  it("keeps the dialog's Stop disabled while the fresh read is in flight", async () => {
    const user = userEvent.setup();
    link.refetch.mockImplementation(() => new Promise(() => {}));
    daemon.data = status();
    render(<ConnectionSection />);

    await user.click(screen.getByRole("button", { name: "Stop daemon…" }));

    expect(screen.getByRole("button", { name: "Stop daemon" })).toBeDisabled();
  });

  it("warns of connector silence only when a connector is running", async () => {
    const user = userEvent.setup();
    connectorRows.data = [{ id: "telegram", status: "running" }];
    daemon.data = status();
    render(<ConnectionSection />);

    await user.click(screen.getByRole("button", { name: "Stop daemon…" }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      /Telegram, Discord or iMessage will get no reply and no error/,
    );
  });

  it("cannot be asked of a daemon this window cannot reach", () => {
    link.connected = false;
    render(<ConnectionSection />);

    expect(screen.getByRole("button", { name: "Stop daemon…" })).toBeDisabled();
  });
});

/**
 * §6.3: a stopped daemon is a state, not an incident. The card says who
 * stopped it in the neutral token, `Start daemon` replaces `Reconnect`, and
 * no stale failure is drawn as if it were the reason.
 */
describe("while the daemon is stopped", () => {
  it("says this window stopped it and offers Start, not Reconnect or Stop", async () => {
    const user = userEvent.setup();
    link.connected = false;
    link.stopIntent = "stopped_here";
    link.lastError = "WebSocket connection error";
    render(<ConnectionSection />);

    expect(screen.getByText("Daemon stopped")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "stopped" })).toBeInTheDocument();
    expect(screen.getByText(/^stopped /)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reconnect" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Stop daemon…" })).toBeNull();
    expect(screen.queryByLabelText("Why the daemon is unreachable")).toBeNull();

    await user.click(screen.getByRole("button", { name: "Start daemon" }));
    expect(link.start).toHaveBeenCalledTimes(1);
    expect(link.reconnect).not.toHaveBeenCalled();
  });

  /**
   * The POST's `200` closes the dialog, but the old process can hold its
   * lock for up to 15 s more; a daemon started then loses the lock race and
   * exits. Start waits for the shell's answer, and the title is that answer.
   */
  it("holds Start while the stop is still in its shutdown tail", async () => {
    const user = userEvent.setup();
    link.connected = false;
    link.stopIntent = "stopped_here";
    link.stopPhase = "stopping";
    const { rerender } = render(<ConnectionSection />);

    expect(screen.getByText("Stopping the daemon…")).toBeInTheDocument();
    expect(screen.queryByText("Daemon stopped")).toBeNull();
    const held = screen.getByRole("button", { name: "Stopping…" });
    expect(held).toBeDisabled();
    fireEvent.click(held);
    expect(link.start).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Start daemon" })).toBeNull();

    // The wait answered: the process is gone and its lock free.
    link.stopPhase = "stopped";
    rerender(<ConnectionSection />);
    expect(screen.getByText("Daemon stopped")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start daemon" }));
    expect(link.start).toHaveBeenCalledTimes(1);
  });

  it("titles the card by what the wait found, not by the request", () => {
    link.connected = false;
    link.stopIntent = "stopped_here";
    const titles: Array<[typeof link.stopPhase, string]> = [
      ["still_alive", "Daemon did not stop"],
      ["lock_still_held", "Daemon exited, lock still held"],
      ["unconfirmed", "Daemon stop not confirmed"],
    ];
    for (const [phase, title] of titles) {
      link.stopPhase = phase;
      const { unmount } = render(<ConnectionSection />);
      expect(screen.getByText(title)).toBeInTheDocument();
      expect(screen.queryByText("Daemon stopped")).toBeNull();
      expect(screen.getByText(/^stop asked /)).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Start daemon" }),
      ).toBeEnabled();
      unmount();
    }
  });

  it("says when it was stopped from elsewhere", () => {
    link.connected = false;
    link.stopIntent = "stopped_elsewhere";
    render(<ConnectionSection />);

    expect(
      screen.getByText("Daemon stopped from elsewhere"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Start daemon" }),
    ).toBeInTheDocument();
  });
});

describe("Use (storage design §9)", () => {
  beforeEach(() => {
    useProjectStore.setState({ path: null, id: null });
    useUiStore.setState({ toast: null });
  });

  it("keeps the root the daemon answered, not the text that was typed", async () => {
    const user = userEvent.setup();
    choose.answer = {
      id: "0b5c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d",
      root: "/Users/dev/repo",
      name: "-Users-dev-repo",
      missing: false,
    };
    render(<ConnectionSection />);

    await user.type(
      screen.getByLabelText("Project path"),
      "/Users/dev/repo/src",
    );
    await user.click(screen.getByRole("button", { name: "Use" }));

    expect(choose.mutate).toHaveBeenCalledTimes(1);
    expect(choose.mutate.mock.calls[0]?.[0]).toBe("/Users/dev/repo/src");
    expect(useProjectStore.getState().path).toBe("/Users/dev/repo");
    // R22: and the project's id, which is what survives a re-point made from
    // anywhere else.
    expect(useProjectStore.getState().id).toBe(
      "0b5c1d2e-3f40-4a5b-8c6d-7e8f9a0b1c2d",
    );
    expect(screen.getByLabelText("Project path")).toHaveValue(
      "/Users/dev/repo",
    );
    expect(useUiStore.getState().toast).toBe(
      "Project set to /Users/dev/repo — new runs will use it",
    );
  });

  it("shows the daemon's refusal as written and keeps the project the window had", async () => {
    const user = userEvent.setup();
    useProjectStore.setState({ path: "/Users/dev/repo" });
    choose.refusal = new Error(
      "/Users/dev is, contains or lies inside the OpenAlpaca home store, so it cannot be a project. Name the project directory itself",
    );
    render(<ConnectionSection />);

    const field = screen.getByLabelText("Project path");
    await user.clear(field);
    await user.type(field, "/Users/dev");
    await user.click(screen.getByRole("button", { name: "Use" }));

    expect(
      screen.getByText(
        /so it cannot be a project\. Name the project directory itself$/,
      ),
    ).toBeInTheDocument();
    expect(useProjectStore.getState().path).toBe("/Users/dev/repo");
  });

  it("names the root the daemon resolved the window's path to", () => {
    useProjectStore.setState({ path: "/Users/dev/repo/src" });
    daemon.data = status({ project_root: "/Users/dev/repo" });
    render(<ConnectionSection />);

    expect(screen.getByText("/Users/dev/repo")).toBeInTheDocument();
    expect(screen.queryByText("/Users/dev/repo/src")).toBeNull();
  });

  it("says so when the window's path is in no project", () => {
    useProjectStore.setState({ path: "/Users/dev/notes" });
    daemon.data = status({ project_root: null });
    render(<ConnectionSection />);

    // R22: the folder may have moved (a re-point from the CLI, or by hand),
    // where `Use` on the old path would only be refused.
    expect(
      screen.getByText(
        "/Users/dev/notes is in no project: no git repository holds it and it was not chosen with Use. Its folder may have moved: Use its new folder, or Re-point… its project in the list below. If the folder is still there, press Use to make it one.",
      ),
    ).toBeInTheDocument();
    // Its turns are filed with no project, so the card promises no folder
    // under projects/.
    expect(
      screen.getByText(/^No project: runs are recorded without one/),
    ).toBeInTheDocument();
  });

  it("says a run's files are kept under projects/ at home, never in the project folder", () => {
    useProjectStore.setState({ path: "/Users/dev/repo" });
    daemon.data = status({ project_root: "/Users/dev/repo" });
    render(<ConnectionSection />);

    expect(
      screen.getByText(
        /kept under projects\/ in the home store \(\/home\/\.openalpaca\); nothing is written into the project folder/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/<project>\/\.openalpaca/)).toBeNull();
  });
});

describe("projectCardRoot", () => {
  it("names the resolved root, the stored path until the daemon answers, and flags one in no project", () => {
    expect(projectCardRoot(null, "/r")).toEqual({
      text: "none",
      unresolved: false,
    });
    expect(projectCardRoot("/r/src", "/r")).toEqual({
      text: "/r",
      unresolved: false,
    });
    expect(projectCardRoot("/r/src", undefined)).toEqual({
      text: "/r/src",
      unresolved: false,
    });
    expect(projectCardRoot("/notes", null)).toEqual({
      text: "/notes",
      unresolved: true,
    });
  });
});

/**
 * The Project card and the Projects list sit side by side, and a re-point or
 * a delete from the list moves the window's project. The card's field must
 * follow: left on the old root, `Use` would post it again — after a delete,
 * the project's own folder is still there, so that press would register the
 * deleted project again, empty.
 */
describe("the Project card follows a re-point or a delete from the list (storage design §6)", () => {
  const REPO = {
    id: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
    root: "/Users/dev/repo",
    name: "-Users-dev-repo",
    missing: false,
  };
  const MOVED = {
    ...REPO,
    root: "/Users/dev/work/repo",
    name: "-Users-dev-work-repo",
  };

  function deletion(dryRun: boolean) {
    return {
      dry_run: dryRun,
      applied: !dryRun,
      project: REPO,
      entries: [],
      counts: {
        sessions: 1,
        messages: 2,
        tool_calls: 0,
        followups: 0,
        tasks: 0,
        spans: 0,
        run_events: 0,
        uploads: 0,
        artifacts: 0,
        memory_notes: 0,
      },
      kept: { uploads: 0, artifacts: 0 },
      removed: dryRun
        ? null
        : { session_dirs: 1, memory_partitions: 1, project_folder: true },
    };
  }

  beforeEach(() => {
    useProjectStore.setState({ path: REPO.root });
    useUiStore.setState({ toast: null });
    daemon.data = status({ project_root: REPO.root });
    projects.list = [REPO];
  });

  it("empties the field, drops the refusal and turns Use off once the window's project's data is deleted", async () => {
    const user = userEvent.setup();
    choose.refusal = new Error("no such directory: /Users/dev/rep");
    projects.plan = deletion(true);
    projects.remove.mockResolvedValue(deletion(false));
    render(<ConnectionSection />);

    const field = screen.getByLabelText("Project path");
    expect(field).toHaveValue(REPO.root);
    await user.clear(field);
    await user.type(field, "/Users/dev/rep");
    await user.click(screen.getByRole("button", { name: "Use" }));
    expect(
      screen.getByText("no such directory: /Users/dev/rep"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete data…" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Delete data",
      }),
    );

    await waitFor(() => expect(useProjectStore.getState().path).toBeNull());
    expect(projects.remove).toHaveBeenCalledWith({
      path: REPO.root,
      dryRun: false,
    });
    expect(screen.getByLabelText("Project path")).toHaveValue("");
    expect(screen.queryByText("no such directory: /Users/dev/rep")).toBeNull();
    expect(screen.getByRole("button", { name: "Use" })).toBeDisabled();
  });

  it("puts the new root in the field once the window's project is re-pointed", async () => {
    const user = userEvent.setup();
    projects.repoint.mockResolvedValue({
      old_path: REPO.root,
      new_path: MOVED.root,
      moved: { artifacts: 0, sessions: 1, tasks: 0, messages: 2, followups: 0 },
      project: MOVED,
    });
    render(<ConnectionSection />);
    expect(screen.getByLabelText("Project path")).toHaveValue(REPO.root);

    await user.click(screen.getByRole("button", { name: "Re-point…" }));
    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText("New project folder"),
      MOVED.root,
    );
    const press = within(dialog).getByRole("button", { name: "Re-point" });
    await waitFor(() => expect(press).toBeEnabled());
    await user.click(press);

    await waitFor(() =>
      expect(useProjectStore.getState().path).toBe(MOVED.root),
    );
    expect(projects.repoint).toHaveBeenCalledWith({
      from: REPO.root,
      to: MOVED.root,
    });
    expect(screen.getByLabelText("Project path")).toHaveValue(MOVED.root);
  });
});

/**
 * N-GUI-1: while the window does not yet know which store the daemon serves,
 * text typed in the Project field survives the store's own restore, and a
 * Use answered after the daemon was replaced in that moment sets nothing.
 */
describe("the Project card while the served store is not yet known (N-GUI-1)", () => {
  const A = {
    baseUrl: "http://127.0.0.1:9999",
    token: "test-token",
    instanceId: "aaaa1111",
  };
  const B = {
    baseUrl: "http://127.0.0.1:9998",
    token: "test-token",
    instanceId: "bbbb2222",
  };

  beforeEach(() => {
    resetConnection();
    localStorage.clear();
    useUiStore.setState({ toast: null });
    // The tests above leave the scope unknown and may leave a choice made
    // in memory; these start from a window that has made none.
    useStoreScope.setState({ root: null, phase: "pending", message: null });
    useProjectStore.setState({
      path: null,
      id: null,
      choice: null,
      starts: [],
      deferred: null,
      appChange: null,
    });
  });

  afterEach(() => {
    useStoreScope.setState({ root: null, phase: "pending", message: null });
    useProjectStore.setState({
      path: null,
      id: null,
      choice: null,
      starts: [],
      deferred: null,
      appChange: null,
    });
    resetConnection();
    localStorage.clear();
  });

  it("keeps text typed in the project field when the saved project comes back", async () => {
    const user = userEvent.setup();
    const key = scopedKey(PROJECT_STORAGE_KEY, "/stores/a");
    const saved = JSON.stringify({ root: "/Users/dev/saved", id: "id-s" });
    localStorage.setItem(key, saved);
    const typed = render(<ConnectionSection />);
    await user.type(screen.getByLabelText("Project path"), "/Users/dev/typed");
    act(() => {
      useStoreScope.getState().restore("/stores/a");
      useProjectStore.getState().restoreFor("/stores/a");
    });
    expect(useProjectStore.getState().path).toBe("/Users/dev/saved");
    expect(screen.getByLabelText("Project path")).toHaveValue(
      "/Users/dev/typed",
    );
    typed.unmount();

    // An untouched field shows the project that came back.
    useStoreScope.setState({ root: null, phase: "pending", message: null });
    useProjectStore.setState({ path: null, id: null, appChange: null });
    render(<ConnectionSection />);
    act(() => {
      useStoreScope.getState().restore("/stores/a");
      useProjectStore.getState().restoreFor("/stores/a");
    });
    expect(screen.getByLabelText("Project path")).toHaveValue(
      "/Users/dev/saved",
    );
  });

  it("a project set with Use and answered after the daemon changed while the store was unknown is not set", async () => {
    const beta = JSON.stringify({ root: "/work/beta", id: "id-b" });
    const keyB = scopedKey(PROJECT_STORAGE_KEY, "/stores/b");
    const answer = { id: "id-x", root: "/work/x", name: "x", missing: false };
    type Held = { onSuccess?: (project: typeof answer) => void };

    for (const replaced of [true, false]) {
      resetConnection();
      localStorage.clear();
      localStorage.setItem(keyB, beta);
      useStoreScope.setState({ root: null, phase: "pending", message: null });
      useProjectStore.setState({ path: null, id: null, choice: null });
      useUiStore.setState({ toast: null });
      fixtureHost!.answerConnection(A);
      await act(() => ensureConnection());
      const user = userEvent.setup();
      let held: Held | undefined;
      choose.mutate.mockImplementationOnce((_path, options) => {
        held = options;
      });
      const view = render(<ConnectionSection />);
      await user.type(screen.getByLabelText("Project path"), "/work/x");
      await user.click(screen.getByRole("button", { name: "Use" }));
      expect(held).toBeDefined();

      if (replaced) {
        fixtureHost!.answerConnection(B);
        await act(() => refreshConnection());
        act(() => useProjectStore.getState().discardInterim());
        act(() => held?.onSuccess?.(answer));
        expect(useProjectStore.getState().path).toBeNull();
        expect(useUiStore.getState().toast).toBeNull();
        expect(screen.getByLabelText("Project path")).toHaveValue("/work/x");
        act(() => {
          useStoreScope.getState().restore("/stores/b");
          useProjectStore.getState().restoreFor("/stores/b");
        });
        expect(useProjectStore.getState().path).toBe("/work/beta");
        expect(localStorage.getItem(keyB)).toBe(beta);
      } else {
        // Answered on the same connection: Use works while the store is
        // unknown, as at any other time.
        act(() => held?.onSuccess?.(answer));
        expect(useProjectStore.getState().path).toBe("/work/x");
        expect(useUiStore.getState().toast).toBe(
          "Project set to /work/x — new runs will use it",
        );
      }
      view.unmount();
    }
  });
});
