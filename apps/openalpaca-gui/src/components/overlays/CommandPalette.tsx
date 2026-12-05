/**
 * `CommandPalette` (DESIGN_SPEC §3.33, §2.6, §4.4).
 *
 * The overlay is the design's own: `rgba(30,29,27,.28)` at z-50, dismissed only
 * when the click lands on the overlay itself, with a 560px dialog pinned 120px
 * from the top. Escape is not handled here — `useGlobalKeys` owns the ordered
 * escape ladder and the palette is its first rung, and the shortcuts the rows
 * advertise are bound once at the app root, not here, so a key cannot fire two
 * listeners while the palette is open.
 *
 * Two departures from the export, both required by the brief:
 *
 *  * **Filtering and keyboard navigation are real.** §3.33 says the export
 *    implements neither and prescribes a substring match over `group + label`;
 *    ↑/↓/Home/End move the selection and ↵ runs it. The highlight belongs to
 *    a row and its target, not to a position (N-GUI-3): it stays on its row as
 *    the list changes, and when the row or its target goes nothing is
 *    highlighted — and ↵ does nothing — until a key, the pointer or a new
 *    query chooses again. An `Approve` row is chosen only by a key, bound to
 *    its request: opening the palette, typing, its arriving and the pointer
 *    never highlight it — when it would be the first row nothing is
 *    highlighted — and a held ↵'s repeat never runs it; a click runs it. A
 *    key that belongs to an input method — the ↵ that commits its text, its
 *    candidate arrows — selects no row and runs none.
 *  * **The `Find <filename>` rows are a query.** `GET /v1/artifacts?q=` is
 *    asked for whatever was typed and one row is appended per hit, opening that
 *    artifact in the Library on the Preview tab. No text, no rows — the palette
 *    never invents a filename to offer.
 *
 * `pendingConfirmation` defaults to the confirmation the chat lane publishes;
 * without one the `Approve` row simply does not exist.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Scrim } from "@/components/ui";
import { useArtifacts } from "@/hooks/useArtifacts";
import { cn } from "@/lib/cn";
import { escapeHiddenLine } from "@/lib/hidden-chars";
import { useUiStore } from "@/stores/ui";

import { filterCommands, shortcutLabel, type Command } from "./commands";
import {
  useCommandCatalog,
  type PendingConfirmation,
} from "./useCommandCatalog";

export interface CommandPaletteProps {
  /**
   * Overrides the confirmation the chat lane publishes. Left unset, the
   * palette reads the published one.
   */
  pendingConfirmation?: PendingConfirmation | null;
}

/** Mounted only while `paletteOpen`, so its queries do not run at rest. */
export function CommandPalette({ pendingConfirmation }: CommandPaletteProps) {
  const open = useUiStore((s) => s.paletteOpen);
  if (!open) return null;
  return <PaletteDialog pendingConfirmation={pendingConfirmation} />;
}

/** Enough hits to be useful without pushing the commands off the dialog. */
const FIND_LIMIT = 5;

/**
 * An `Approve` row runs only after a deliberate choice (Astra's decision
 * of 2026-12-01): a key — ↓, ↑, Home, End — or a click. Opening the
 * palette, typing, its arriving and the pointer never highlight it.
 */
function isApproval(command: Command): boolean {
  return command.group === "Approve";
}

/**
 * The highlight, by identity: `first` is resolved once to the first row (on
 * open and on each new query, or to the first row to arrive), or to `none`
 * when that row is an `Approve` row; `row` holds a command's id — its target
 * included — and `none` is a cleared highlight waiting for a deliberate
 * choice.
 */
type Highlight =
  { kind: "first" } | { kind: "row"; id: string } | { kind: "none" };

function PaletteDialog({ pendingConfirmation }: CommandPaletteProps) {
  const setPaletteOpen = useUiStore((s) => s.setPaletteOpen);
  const openArtifact = useUiStore((s) => s.openArtifact);

  const commands = useCommandCatalog(pendingConfirmation);

  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState<Highlight>({ kind: "first" });
  const inputRef = useRef<HTMLInputElement>(null);

  const needle = query.trim();
  const artifacts = useArtifacts(
    { q: needle, limit: FIND_LIMIT },
    { enabled: needle !== "" },
  );

  const results = useMemo(() => {
    const matched = filterCommands(commands, query);
    if (needle === "") return matched;
    const finds: Command[] = (artifacts.data?.artifacts ?? []).map(
      (artifact) => ({
        id: `find.${artifact.id}`,
        group: "Find",
        // An agent's file name: each hidden character as `<U+XXXX>`.
        label: escapeHiddenLine(artifact.name).text,
        run: () => {
          setPaletteOpen(false);
          // Sets the view, the selection, the Preview tab and the Library's
          // side — a project file's results, else by-products — in one action.
          openArtifact(artifact.id, artifact.in_project);
        },
      }),
    );
    return [...matched, ...finds];
  }, [commands, query, needle, artifacts.data, openArtifact, setPaletteOpen]);

  // The highlight follows its row as the list changes, never a position.
  // Adjusted while rendering, in place in the same render as the change:
  // `first` resolves once to the first row — never an `Approve` row: with
  // one first it resolves to none — and a row that is gone — or whose
  // target is (its id carries it) — clears the highlight. Nothing silently
  // moves it onto another row.
  const firstRow = results[0];
  if (highlight.kind === "first" && firstRow !== undefined) {
    // `first` never lands on an `Approve` row: with one first, nothing is
    // highlighted until a key chooses — opening and typing never authorize.
    setHighlight(
      isApproval(firstRow)
        ? { kind: "none" }
        : { kind: "row", id: firstRow.id },
    );
  } else if (
    highlight.kind === "row" &&
    !results.some((command) => command.id === highlight.id)
  ) {
    setHighlight({ kind: "none" });
  }
  const activeIndex =
    highlight.kind === "row"
      ? results.findIndex((command) => command.id === highlight.id)
      : -1;
  const active = activeIndex >= 0 ? results[activeIndex] : undefined;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const runCommand = useCallback((command: Command) => {
    command.run();
  }, []);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      // A key that belongs to an input method is the input method's: it selects
      // no row and runs none — its candidate arrows are no deliberate choice,
      // and "Enter committing composition never runs a palette command".
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (results.length === 0) return;
      const choose = (command: Command | undefined): void => {
        if (command !== undefined) {
          setHighlight({ kind: "row", id: command.id });
        }
      };
      if (event.key === "ArrowDown") {
        event.preventDefault();
        // From no highlight, the first row.
        choose(
          activeIndex >= 0
            ? results[(activeIndex + 1) % results.length]
            : results[0],
        );
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        // From no highlight, the last row.
        choose(
          results[
            activeIndex >= 0
              ? (activeIndex - 1 + results.length) % results.length
              : results.length - 1
          ],
        );
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        choose(results[0]);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        choose(results[results.length - 1]);
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        // A held Enter's repeat never approves (Astra's decision of
        // 2026-12-01); prevented, so a focused row button does not run either.
        if (event.repeat && active !== undefined && isApproval(active)) return;
        // With nothing highlighted, Enter does nothing.
        if (active !== undefined) runCommand(active);
      }
    },
    [active, activeIndex, results, runCommand],
  );

  return (
    <Scrim
      variant="veil"
      zIndex={50}
      closeOnSelfOnly
      onClose={() => setPaletteOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        onKeyDown={onKeyDown}
        className="w-palette overflow-hidden rounded-4xl border border-line-popover bg-raised shadow-dialog"
      >
        <div className="flex items-center gap-[10px] border-b border-line-hair px-[16px] py-[14px]">
          <span aria-hidden className="font-mono text-sm text-faint">
            ⌘K
          </span>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-controls="oa-palette-list"
            aria-activedescendant={
              active === undefined ? undefined : `oa-palette-${active.id}`
            }
            aria-label="Run a command"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setHighlight({ kind: "first" });
            }}
            placeholder="Run a command, steer a task, find an artifact…"
            className="min-w-0 flex-1 border-none bg-transparent font-sans text-lg text-ink outline-none placeholder:text-faint"
          />
          <span aria-hidden className="font-mono text-xs text-faint">
            esc
          </span>
        </div>

        <div id="oa-palette-list" role="listbox" className="p-[8px]">
          {results.map((command) => (
            <PaletteRow
              key={command.id}
              command={command}
              active={command.id === active?.id}
              onHover={() => {
                // Visual only on an `Approve` row: the pointer never arms ↵ there.
                if (!isApproval(command)) {
                  setHighlight({ kind: "row", id: command.id });
                }
              }}
              onRun={() => runCommand(command)}
            />
          ))}

          {results.length === 0 && (
            <p className="m-0 px-[10px] py-[9px] text-md text-muted-fg">
              {artifacts.isLoading
                ? "Searching the library…"
                : "No commands or files match that."}
            </p>
          )}

          {artifacts.error !== null && (
            <p className="mt-[4px] mb-0 border-t border-line-hair px-[10px] pt-[9px] font-mono text-2xs-plus text-faint">
              The library could not be searched — {artifacts.error.message}
            </p>
          )}
        </div>
      </div>
    </Scrim>
  );
}

interface PaletteRowProps {
  command: Command;
  active: boolean;
  onHover: () => void;
  onRun: () => void;
}

function PaletteRow({ command, active, onHover, onRun }: PaletteRowProps) {
  const shortcut = shortcutLabel(command);
  return (
    <button
      type="button"
      role="option"
      id={`oa-palette-${command.id}`}
      aria-selected={active}
      onMouseEnter={onHover}
      onClick={onRun}
      className={cn(
        "flex w-full cursor-pointer items-center gap-[11px] rounded-lg border-none px-[10px] py-[9px] text-left",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue",
        active
          ? "bg-muted-2"
          : cn("bg-transparent", isApproval(command) && "hover:bg-muted-2"),
      )}
    >
      <span className="w-[66px] shrink-0 font-mono text-2xs tracking-tag text-muted-fg uppercase">
        {command.group}
      </span>
      <span className="min-w-0 flex-1 text-md wrap-anywhere text-ink">
        {command.label}
      </span>
      {shortcut !== null && (
        <span className="font-mono text-xs text-faint">{shortcut}</span>
      )}
    </button>
  );
}
