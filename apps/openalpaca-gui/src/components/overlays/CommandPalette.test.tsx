import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render as renderRaw,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetConnection } from "@/lib/connection";
import { fixtureHost } from "@/lib/host/fixture";
import { useConfirmationStore } from "@/stores/confirmation";
import { useUiStore } from "@/stores/ui";

import { CommandPalette } from "./CommandPalette";

const tasks = vi.hoisted(() => ({
  data: [{ id: "b41c8e02", title: "Connector audit" }],
}));

vi.mock("@/hooks/useTasks", () => ({
  useTasks: () => tasks,
}));

beforeEach(() => {
  fixtureHost!.answerConnection({
    baseUrl: "http://127.0.0.1:9999",
    token: "test-token",
    instanceId: "7f3a1122",
  });
});

/** The rows `GET /v1/artifacts?q=` answers with; empty unless a test sets it. */
let hits: { id: string; name: string; in_project?: boolean }[] = [];
let searches: string[] = [];

function render(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const wrap = (node: React.ReactElement) => (
    <QueryClientProvider client={client}>{node}</QueryClientProvider>
  );
  const result = renderRaw(wrap(ui));
  return {
    ...result,
    rerender: (next: React.ReactElement) => result.rerender(wrap(next)),
  };
}

beforeEach(() => {
  hits = [];
  searches = [];
  useConfirmationStore.setState({ pending: null });
  resetConnection();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown) => {
      const url = new URL(String(input));
      searches.push(url.searchParams.get("q") ?? "");
      return new Response(
        JSON.stringify({
          artifacts: hits.map((hit) => ({
            ...hit,
            kind: "markdown",
            mime_type: "text/markdown",
            size_bytes: 1,
            task_id: null,
            task_title: null,
            agent_id: null,
            agent_template_id: null,
            version: 1,
            version_count: 1,
            summary: null,
            metadata: null,
            created_at: "2026-09-05T10:00:00Z",
            updated_at: "2026-09-05T10:00:00Z",
            origin: "produced",
            pinned: false,
            missing: false,
            path: `/tmp/${hit.name}`,
            project_root: null,
            rel_path: hit.name,
            in_project: hit.in_project ?? false,
            openable: true,
          })),
          total: hits.length,
        }),
        { status: 200 },
      );
    }),
  );
  useUiStore.setState({
    paletteOpen: true,
    view: "chat",
    dense: false,
    settingsSectionId: "connection",
    steerTargetRunId: null,
    openArtifactId: null,
  });
});

describe("CommandPalette (§3.33)", () => {
  it("renders nothing while the palette is closed", () => {
    useUiStore.setState({ paletteOpen: false });
    const { container } = render(<CommandPalette />);
    expect(container).toBeEmptyDOMElement();
  });

  it("focuses the input on mount", () => {
    render(<CommandPalette />);
    expect(screen.getByRole("combobox")).toHaveFocus();
  });

  it("filters as you type over group + label", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    await user.type(screen.getByRole("combobox"), "librar");
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(1);
    expect(options[0]).toHaveTextContent("Library — artifacts");
  });

  it("says so when nothing matches", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    await user.type(screen.getByRole("combobox"), "zzzz");
    await waitFor(() =>
      expect(
        screen.getByText("No commands or files match that."),
      ).toBeInTheDocument(),
    );
    expect(screen.queryAllByRole("option")).toHaveLength(0);
  });

  it("moves the selection with the arrow keys and runs it with Enter", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);

    // Row 0 is `New background job`; row 1 is the Steer row for the active run.
    await user.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await user.keyboard("{Enter}");
    const state = useUiStore.getState();
    expect(state.paletteOpen).toBe(false);
    expect(state.steerTargetRunId).toBe("b41c8e02");
  });

  it("wraps the selection at both ends", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    const count = screen.getAllByRole("option").length;
    await user.keyboard("{ArrowUp}");
    expect(screen.getAllByRole("option")[count - 1]).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("dispatches a Go command into the ui store", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    await user.click(screen.getByRole("option", { name: /Work — all runs/ }));
    expect(useUiStore.getState().view).toBe("work");
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("opens Settings on the section the command names", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    await user.click(
      screen.getByRole("option", { name: /Settings — tools & extensions/ }),
    );
    expect(useUiStore.getState().view).toBe("settings");
    expect(useUiStore.getState().settingsSectionId).toBe("tools");
  });

  it("only offers Approve when the chat lane has a pending confirmation", async () => {
    const onApprove = vi.fn();
    const { rerender } = render(<CommandPalette />);
    expect(screen.queryByRole("option", { name: /Approve/ })).toBeNull();

    rerender(
      <CommandPalette
        pendingConfirmation={{
          toolName: "shell_execute",
          hidden: 0,
          count: 1,
          requestId: "req-1",
          onApprove,
        }}
      />,
    );
    await userEvent
      .setup()
      .click(
        screen.getByRole("option", { name: /Approve pending shell_execute/ }),
      );
    expect(onApprove).toHaveBeenCalledOnce();
  });

  /**
   * The row approves with the name alone on it, and answers the oldest of the
   * prompts pending: what the chat lane publishes with the confirmation — how
   * many are pending, and the card's hidden-character count — goes beside it.
   */
  it("says the published queue and hidden-character count on its Approve row", () => {
    useConfirmationStore.setState({
      pending: {
        toolName: "shell_execute",
        hidden: 2,
        count: 2,
        runId: null,
        requestId: "req-1",
        approve: vi.fn(),
        deny: vi.fn(),
      },
    });
    render(<CommandPalette />);
    expect(
      screen.getByRole("option", {
        name: /Approve pending shell_execute · oldest of 2 pending · its card shows 2 hidden characters/,
      }),
    ).toBeInTheDocument();
  });

  /**
   * The dialog clips what overflows it, and `Approve pending <name>` approves:
   * a name with no break opportunity wraps inside the row instead.
   */
  it("wraps a row's label too long for the dialog instead of clipping it", () => {
    render(
      <CommandPalette
        pendingConfirmation={{
          toolName: `srv__${"x".repeat(200)}`,
          hidden: 0,
          count: 1,
          requestId: "req-1",
          onApprove: vi.fn(),
        }}
      />,
    );
    const option = screen.getByRole("option", { name: /Approve pending/ });
    expect(within(option).getByText(/Approve pending/)).toHaveClass(
      "min-w-0",
      "wrap-anywhere",
    );
  });

  it("offers no Find row, and asks for nothing, until something is typed", () => {
    render(<CommandPalette />);
    expect(screen.queryByRole("option", { name: /\.md/ })).toBeNull();
    expect(searches).toHaveLength(0);
  });

  it("searches the library for what was typed and opens the hit", async () => {
    hits = [{ id: "art-1", name: "connector-audit-findings.md" }];
    const user = userEvent.setup();
    render(<CommandPalette />);

    await user.type(screen.getByRole("combobox"), "findings");

    const row = await screen.findByRole("option", {
      name: /connector-audit-findings\.md/,
    });
    expect(searches.at(-1)).toBe("findings");

    await user.click(row);
    const state = useUiStore.getState();
    expect(state.paletteOpen).toBe(false);
    expect(state.view).toBe("library");
    expect(state.openArtifactId).toBe("art-1");
    expect(state.libraryTab).toBe("preview");
  });

  it("names a found file escaped, never raw (S6a M2)", async () => {
    hits = [{ id: "art-7", name: "docs/\u{202E}notes\u{200B}.md" }];
    const user = userEvent.setup();
    render(<CommandPalette />);

    await user.type(screen.getByRole("combobox"), "notes");

    expect(
      await screen.findByRole("option", {
        name: /docs\/<U\+202E>notes<U\+200B>\.md/,
      }),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("\u{202E}");
    expect(document.body.textContent).not.toContain("\u{200B}");
  });

  it("opens a found project file on the Library's results side", async () => {
    hits = [{ id: "art-9", name: "src/main.rs", in_project: true }];
    useUiStore.setState({ libraryResults: false });
    const user = userEvent.setup();
    render(<CommandPalette />);

    await user.type(screen.getByRole("combobox"), "main");
    await user.click(
      await screen.findByRole("option", { name: /src\/main\.rs/ }),
    );

    expect(useUiStore.getState()).toMatchObject({
      view: "library",
      openArtifactId: "art-9",
      libraryResults: true,
    });
  });
});

/**
 * The highlight when the rows change under it. The Approve row comes and goes
 * with the pending confirmation (it sits above the Go rows), and a row's
 * target is part of what it is (N-GUI-3): the highlight belongs to a row and
 * its target, stays on its row as rows come and go, and goes with it — and
 * Enter runs only the row it is on.
 */
describe("CommandPalette — the highlight across a changing list", () => {
  const PENDING = {
    toolName: "shell_execute",
    hidden: 0,
    count: 1,
    requestId: "req-1",
    onApprove: vi.fn(),
  };

  /** The indices of the options marked selected. */
  function selectedRows(): number[] {
    return screen
      .getAllByRole("option")
      .flatMap((option, index) =>
        option.getAttribute("aria-selected") === "true" ? [index] : [],
      );
  }

  it("keeps the highlight on a real row as the Approve row leaves and returns", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <CommandPalette pendingConfirmation={PENDING} />,
    );
    const rows = screen.getAllByRole("option").length;

    await user.keyboard("{End}");
    expect(selectedRows()).toEqual([rows - 1]);

    // The card is answered elsewhere: one row fewer, and the last command is
    // still the one highlighted.
    rerender(<CommandPalette />);
    expect(screen.getAllByRole("option")).toHaveLength(rows - 1);
    expect(selectedRows()).toEqual([rows - 2]);

    // A new card: the row is back above, and the highlight stays on the
    // command it was on, one row further down.
    rerender(<CommandPalette pendingConfirmation={PENDING} />);
    expect(screen.getAllByRole("option")).toHaveLength(rows);
    expect(selectedRows()).toEqual([rows - 1]);

    await user.keyboard("{ArrowDown}");
    expect(selectedRows()).toEqual([0]);
  });

  it("runs the row still highlighted when the list shrank", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />,
    );

    await user.keyboard("{End}");
    rerender(<CommandPalette />);
    // The highlighted row is still Settings — tools & extensions, now the
    // last of fewer rows.
    const options = screen.getAllByRole("option");
    const last = options[options.length - 1];
    expect(last).toHaveAccessibleName(/Settings — tools & extensions/);
    expect(last).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");

    const state = useUiStore.getState();
    expect(state.view).toBe("settings");
    expect(state.settingsSectionId).toBe("tools");
    expect(state.paletteOpen).toBe(false);
    expect(onApprove).not.toHaveBeenCalled();
  });

  /** The combobox's `aria-activedescendant`, or null without one. */
  function activeDescendant(): string | null {
    return screen.getByRole("combobox").getAttribute("aria-activedescendant");
  }

  function option(name: RegExp): HTMLElement {
    return screen.getByRole("option", { name });
  }

  it("keeps an unrelated command highlighted through list changes, and approves nothing", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<CommandPalette />);

    // `New background job`, Steer, `Chat — conversation`, then Work.
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(option(/Work — all runs/)).toHaveAttribute("aria-selected", "true");

    for (const pendingConfirmation of [
      { ...PENDING, onApprove },
      { ...PENDING, requestId: "req-2", onApprove },
      undefined,
    ]) {
      rerender(<CommandPalette pendingConfirmation={pendingConfirmation} />);
      const work = option(/Work — all runs/);
      expect(work).toHaveAttribute("aria-selected", "true");
      expect(selectedRows()).toHaveLength(1);
      expect(activeDescendant()).toBe(work.id);
    }

    await user.keyboard("{Enter}");
    expect(useUiStore.getState().view).toBe("work");
    expect(useUiStore.getState().paletteOpen).toBe(false);
    expect(onApprove).not.toHaveBeenCalled();
  });

  it("clears the highlight when the highlighted Approve row's request is no longer pending", async () => {
    const first = vi.fn();
    const second = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <CommandPalette pendingConfirmation={{ ...PENDING, onApprove: first }} />,
    );
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");

    rerender(
      <CommandPalette
        pendingConfirmation={{
          ...PENDING,
          requestId: "req-2",
          onApprove: second,
        }}
      />,
    );
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();

    await user.keyboard("{Enter}");
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });

  it("clears the highlight when the highlighted row leaves the list", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />,
    );
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");

    rerender(<CommandPalette />);
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();

    // A row arriving is no reselection.
    rerender(
      <CommandPalette
        pendingConfirmation={{ ...PENDING, requestId: "req-2", onApprove }}
      />,
    );
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();

    await user.keyboard("{Enter}");
    expect(useUiStore.getState().paletteOpen).toBe(true);
    expect(useUiStore.getState().view).toBe("chat");
    expect(onApprove).not.toHaveBeenCalled();
  });

  it("approves the current request exactly once when its row is chosen", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{Enter}{Enter}");
    expect(onApprove).toHaveBeenCalledOnce();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("chooses again only by a key, the pointer or a new query after the highlight cleared", async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <CommandPalette pendingConfirmation={PENDING} />,
    );

    /** The Approve row chosen by a key, then its request answered elsewhere. */
    async function clear(): Promise<void> {
      rerender(<CommandPalette pendingConfirmation={PENDING} />);
      await user.keyboard("{Home}{ArrowDown}{ArrowDown}");
      expect(option(/Approve pending/)).toHaveAttribute(
        "aria-selected",
        "true",
      );
      rerender(<CommandPalette />);
      expect(selectedRows()).toEqual([]);
      expect(activeDescendant()).toBeNull();
    }
    const last = (): number => screen.getAllByRole("option").length - 1;

    await clear();
    await user.keyboard("{ArrowDown}");
    expect(selectedRows()).toEqual([0]);

    await clear();
    await user.keyboard("{ArrowUp}");
    expect(selectedRows()).toEqual([last()]);

    await clear();
    await user.keyboard("{Home}");
    expect(selectedRows()).toEqual([0]);

    await clear();
    await user.keyboard("{End}");
    expect(selectedRows()).toEqual([last()]);

    await clear();
    await user.hover(option(/Memory — notes/));
    expect(option(/Memory — notes/)).toHaveAttribute("aria-selected", "true");

    await clear();
    await user.type(screen.getByRole("combobox"), "librar");
    expect(option(/Library — artifacts/)).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("clears the highlight when the highlighted Steer row's run is no longer the active one", async () => {
    const user = userEvent.setup();
    const before = tasks.data;
    try {
      const { rerender } = render(<CommandPalette />);
      await user.keyboard("{ArrowDown}");
      expect(option(/Steer Connector audit/)).toHaveAttribute(
        "aria-selected",
        "true",
      );

      // The same title, another run.
      tasks.data = [{ id: "c52d9f13", title: "Connector audit" }];
      rerender(<CommandPalette />);
      expect(selectedRows()).toEqual([]);
      expect(activeDescendant()).toBeNull();

      await user.keyboard("{Enter}");
      expect(useUiStore.getState().steerTargetRunId).toBeNull();
      expect(useUiStore.getState().paletteOpen).toBe(true);
    } finally {
      tasks.data = before;
    }
  });

  it("does not approve on the Enter that commits an input method's text", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");
    const combobox = screen.getByRole("combobox");

    fireEvent.keyDown(combobox, { key: "Enter", isComposing: true });
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);

    fireEvent.keyDown(combobox, { key: "Enter", keyCode: 229 });
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);

    await user.keyboard("{Enter}");
    expect(onApprove).toHaveBeenCalledOnce();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("runs no row on the Enter that commits an input method's text", async () => {
    const user = userEvent.setup();
    render(<CommandPalette />);
    const combobox = screen.getByRole("combobox");
    await user.type(combobox, "work");
    expect(option(/Work — all runs/)).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(combobox, { key: "Enter", isComposing: true });
    expect(useUiStore.getState().view).toBe("chat");
    expect(useUiStore.getState().paletteOpen).toBe(true);

    fireEvent.keyDown(combobox, { key: "Enter", keyCode: 229 });
    expect(useUiStore.getState().view).toBe("chat");
    expect(useUiStore.getState().paletteOpen).toBe(true);

    await user.keyboard("{Enter}");
    expect(useUiStore.getState().view).toBe("work");
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("selects nothing on a key an input method is using", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    const combobox = screen.getByRole("combobox");
    await user.type(combobox, "approve");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();

    // `fireEvent` returns false when a listener called `preventDefault()`.
    expect(
      fireEvent.keyDown(combobox, { key: "ArrowDown", isComposing: true }),
    ).toBe(true);
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();
    expect(
      fireEvent.keyDown(combobox, { key: "ArrowDown", keyCode: 229 }),
    ).toBe(true);
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();

    await user.keyboard("{Enter}");
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);

    // A fresh key still chooses.
    await user.keyboard("{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");
  });

  it("approves nothing on Enter as the palette opens with a request pending", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    expect(activeDescendant()).toBe(option(/New background job/).id);
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "false");

    await user.keyboard("{Enter}");
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(false);
    expect(useUiStore.getState().view).toBe("chat");
  });

  it("highlights nothing when the Approve row is the only match, and Down then Enter approves it once", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    await user.type(screen.getByRole("combobox"), "approve");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();

    await user.keyboard("{Enter}");
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);

    await user.keyboard("{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");
    expect(activeDescendant()).toBe("oa-palette-approve.req-1");

    await user.keyboard("{Enter}");
    expect(onApprove).toHaveBeenCalledOnce();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("does not highlight an Approve row that arrives as the first row", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<CommandPalette />);
    await user.type(screen.getByRole("combobox"), "shell");
    expect(
      await screen.findByText("No commands or files match that."),
    ).toBeInTheDocument();

    rerender(
      <CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />,
    );
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(option(/Approve pending/)).toBeInTheDocument();
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();

    await user.keyboard("{Enter}");
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });

  it("never lets the pointer arm Enter on an Approve row", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    const combobox = screen.getByRole("combobox");
    await user.type(combobox, "approve");
    expect(selectedRows()).toEqual([]);

    await user.hover(option(/Approve pending/));
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "false");
    expect(activeDescendant()).toBeNull();

    await user.keyboard("{Enter}");
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);

    // The pointer on an ordinary row still highlights it.
    await user.clear(combobox);
    expect(activeDescendant()).toBe(option(/New background job/).id);
    await user.hover(option(/Memory — notes/));
    expect(activeDescendant()).toBe(option(/Memory — notes/).id);
    await user.hover(option(/Approve pending/));
    expect(activeDescendant()).toBe(option(/Memory — notes/).id);
    expect(onApprove).not.toHaveBeenCalled();
  });

  it("approves the current request once on a click, with nothing chosen", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "false");

    await user.click(option(/Approve pending/));
    expect(onApprove).toHaveBeenCalledOnce();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });

  it("keeps an Approve row chosen by a key through a reorder and approves it once", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    const before = tasks.data;
    try {
      const { rerender } = render(
        <CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />,
      );
      await user.keyboard("{ArrowDown}{ArrowDown}");
      expect(selectedRows()).toEqual([2]);
      expect(option(/Approve pending/)).toHaveAttribute(
        "aria-selected",
        "true",
      );

      // The Steer row above it goes: the Approve row moves up and stays.
      tasks.data = [];
      rerender(
        <CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />,
      );
      expect(screen.queryByRole("option", { name: /Steer/ })).toBeNull();
      expect(selectedRows()).toEqual([1]);
      expect(activeDescendant()).toBe("oa-palette-approve.req-1");

      // Its label changes; it is still the same request's row.
      rerender(
        <CommandPalette
          pendingConfirmation={{ ...PENDING, count: 2, onApprove }}
        />,
      );
      expect(option(/oldest of 2 pending/)).toHaveAttribute(
        "aria-selected",
        "true",
      );

      await user.keyboard("{Enter}");
      expect(onApprove).toHaveBeenCalledOnce();
      expect(useUiStore.getState().paletteOpen).toBe(false);
    } finally {
      tasks.data = before;
    }
  });

  it("clears a chosen Approve row when another request replaces it or the query is edited", async () => {
    const first = vi.fn();
    const second = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <CommandPalette pendingConfirmation={{ ...PENDING, onApprove: first }} />,
    );
    await user.type(screen.getByRole("combobox"), "approve");
    await user.keyboard("{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");

    // The same label, another request.
    rerender(
      <CommandPalette
        pendingConfirmation={{
          ...PENDING,
          requestId: "req-2",
          onApprove: second,
        }}
      />,
    );
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();
    await user.keyboard("{Enter}");
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);

    await user.keyboard("{ArrowDown}");
    expect(activeDescendant()).toBe("oa-palette-approve.req-2");
    // Typed at the caret: "approve p" still matches the row.
    await user.keyboard(" p");
    expect(screen.getByRole("combobox")).toHaveValue("approve p");
    expect(option(/Approve pending/)).toBeInTheDocument();
    expect(selectedRows()).toEqual([]);
    expect(activeDescendant()).toBeNull();
    await user.keyboard("{Enter}");
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });

  it("never approves on a held Enter's repeat", async () => {
    const onApprove = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette pendingConfirmation={{ ...PENDING, onApprove }} />);
    const combobox = screen.getByRole("combobox");
    await user.type(combobox, "approve");
    await user.keyboard("{ArrowDown}");
    expect(option(/Approve pending/)).toHaveAttribute("aria-selected", "true");

    // `fireEvent` returns false when a listener called `preventDefault()`.
    expect(fireEvent.keyDown(combobox, { key: "Enter", repeat: true })).toBe(
      false,
    );
    expect(onApprove).not.toHaveBeenCalled();
    expect(useUiStore.getState().paletteOpen).toBe(true);

    await user.keyboard("{Enter}");
    expect(onApprove).toHaveBeenCalledOnce();
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });
});
