# OpenAlpaca GUI

Desktop client for OpenAlpaca: a Tauri v2 shell around a React 19 + TypeScript + Tailwind CSS v4 frontend.

The Rust side is deliberately thin. It finds a running `openalpacad` daemon through `discovery.json`, and spawns one if none is alive. Everything else — chat, runs, library, settings — talks straight from the webview to the daemon's HTTP / WebSocket / SSE API. The daemon binary ships inside the app as a Tauri sidecar.

This file is for people changing the GUI. For using it, read [`docs/GUI_Manual.md`](../../docs/GUI_Manual.md).

## Stack

| Concern      | Choice                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| Shell        | Tauri 2 (`src-tauri/`), with the `dialog` plugin only                                                               |
| UI           | React 19, TypeScript 7 (native compiler, `strict`), Vite 8                                                          |
| Styling      | Tailwind CSS 4 via `@tailwindcss/vite`, CSS-first `@theme` in `src/styles.css`                                      |
| Server state | TanStack Query v5                                                                                                   |
| Client state | Zustand v5                                                                                                          |
| Variants     | `tailwind-variants` + `clsx` + `tailwind-merge` (`src/lib/tv.ts`, `src/lib/cn.ts`)                                  |
| Fonts        | `@fontsource/ibm-plex-sans` / `-mono`, self-hosted                                                                  |
| Markdown     | `marked` + `dompurify` for the artifact document preview; the chat transcript uses its own small parser (see below) |
| Code preview | No syntax highlighter. `CodePreview` renders plain, diff-annotated lines                                            |
| Tests        | Vitest + Testing Library + jsdom                                                                                    |
| Icons        | none — the design uses four inline SVGs (`src/lib/icons.tsx`) and text glyphs                                       |

Exact versions are pinned in `package.json`.

Fonts are bundled, never linked: the Tauri CSP declares no `font-src`, so a Google Fonts stylesheet would be blocked at runtime. The design is **light-only** (warm paper); there is no dark mode and no `prefers-color-scheme` branch.

## Prerequisites

- [Bun](https://bun.sh/) — package manager and script runner
- Rust toolchain (pinned by the workspace `rust-toolchain.toml`) — builds both the Tauri shell and the `openalpacad` sidecar

## Commands

Run these from `apps/openalpaca-gui`.

```bash
bun install                # install JS dependencies
bun run tauri dev          # full app: builds the sidecar, then Vite + Tauri with hot reload
bun run dev                # frontend-only Vite dev server (port 1420, strict)
bun run build              # production build — tsc -b, then vite build (output: dist/)
bun run check              # type-check only (app + node configs), no emit
bun run test               # vitest run
bun run test:watch         # vitest in watch mode
bun run format             # prettier --write .
bun run format:check       # prettier --check .
```

The Rust shell is checked from `src-tauri/` with `cargo check` (its `.cargo/config.toml` puts both its target dir and its build-dir in `target/gui`), or from the workspace root with `CARGO_TARGET_DIR=target/gui CARGO_BUILD_BUILD_DIR=target/gui cargo check -p openalpaca_gui` — both variables, the same path. Without them the shell builds into the workspace's build-dir under `~/.cargo/build/` (the root `.cargo/config.toml`), tauri-build's copy of the staged sidecar with it; with `CARGO_TARGET_DIR` alone its final files go to `target/gui` and the rest still to that build-dir.

Two things to know before the first run:

- **`bun run tauri dev` uses your real store.** The shell reads `~/.openalpaca/state/discovery.json` and, when it has to spawn a daemon, starts it with `OPENALPACA_CONFIG_DIR=~/.openalpaca/config` — not the repository's `config/`. Set `OPENALPACA_HOME_STORE` to an absolute path to point the whole thing at a scratch root. If a daemon is already running (from the CLI, or `cargo run -p openalpacad`), the app connects to that one instead of spawning.
- **`bun run dev` alone has no daemon connection.** A plain browser has no Tauri bridge: the host there is a fixture with no answer (`src/lib/host/`), so the two connection commands are refused as they are with no bridge and the rail's status line reads `connection error`. It is good for layout work, not for talking to a daemon. Two opt-in modes of a development build go further:
  - `VITE_OPENALPACA_HOST=fixture bun run dev` gives the page a known connection (`http://127.0.0.1:9999`, token `test-token`), with no daemon behind it.
  - `VITE_OPENALPACA_HOST=dev-server OPENALPACA_HOME_STORE=<absolute path> bun run dev` connects the page to that store's development daemon: the dev server reads the store's `discovery.json` and `daemon.log` for it, through two POST endpoints that answer only the dev server's own Origin (`http://localhost:1420` or `http://127.0.0.1:1420`) and refuse while `OPENALPACA_HOME_STORE` is unset or relative (`scripts/dev-server-host.ts`). Start the daemon yourself, on that store. A development aid with limits the app does not have: it judges the token's expiry only (no protocol mismatch is refused), spawns no daemon, and cannot wait for a stopped daemon to be gone.

### The sidecar

`tauri dev` and `tauri build` run the same sidecar step first, `bun run prepare:sidecar` (`beforeDevCommand` / `beforeBuildCommand` in `src-tauri/tauri.conf.json`, each followed by its frontend half). `scripts/prepare-sidecar.ts`:

1. takes the target triple and the profile from Tauri's CLI when Tauri runs it. A run is Tauri's when `TAURI_ENV_TARGET_TRIPLE` (its `--target`, else src-tauri's cargo `build.target`, else the host) and `TAURI_ENV_PLATFORM_VERSION` are both set, as Tauri sets them for every hook; `TAURI_ENV_DEBUG` is `true` for `tauri dev` and `tauri build --debug` and unset for `tauri build` (a release). It refuses a `--target` naming another triple, `--release` in a debug build, `universal-apple-darwin`, and any of the three variables set without the pair complete: Tauri sets the pair together, so such a variable was exported in the shell. `tauri dev` sets `TAURI_ENV_DEBUG` whatever its flags, so `tauri dev --release` stages a dev daemon. Run by hand, as the release scripts run it, the triple is `--target <triple>` when given, else the host from `rustc -vV`, and the profile `--release`, else dev,
2. runs `cargo build -p openalpacad --locked [--release] [--target <triple>] --message-format=json-render-diagnostics` at the workspace root — with `--target` when one is given or, run by Tauri, when Tauri's triple is not the host's: without `--target` cargo builds for the host, so the hook compares Tauri's triple with `rustc -vV`'s host (for that comparison only, never for the triple). For the host's triple cargo runs as it does by hand, so the hook builds the artifact a by-hand call builds; a cross build (`tauri build --target <triple>`) builds into `<target dir>/<triple>/<profile>/`, or — expected, not shown here — fails in rustc when that target is not installed (`rustup target add <triple>`). Cargo decides what is fresh, and the daemon's executable path is read from cargo's own `compiler-artifact` message, so `CARGO_TARGET_DIR`, a `[build] target-dir`, a `--target` triple and the profile are all followed (nothing hard-codes `target/<profile>`, and no two binaries' mtimes are compared),
3. copies that artifact to `src-tauri/bin/openalpacad-<triple>[.exe]`, stamped with the time of the copy (tauri-build re-copies the sidecar into the shell's target dir only when the staged file is newer than its last run), and writes beside it `<name>.sha256` (the sha256 of the staged bytes, `shasum -a 256` format) and `<name>.provenance.json` (the staged sha256, git HEAD and dirty flag, the profile and the triple with where each came from, `rustc -V`, the `Cargo.lock`'s sha256, a UTC timestamp, cargo's artifact path — values read, never produced by running the daemon).

What the environment cannot show: Tauri adds its variables to the hook's environment and removes none, so a `TAURI_ENV_DEBUG=true` exported in the shell reaches `tauri build`'s release hook too, and that run cannot be told apart from `tauri build --debug`'s — it stages a dev daemon into the release bundle. The refusal of a lone `TAURI_ENV_DEBUG` is an early warning in a run by hand, not that protection. A release is protected by the release scripts: their first, by-hand `--release` call refuses the exported variable before `tauri build` starts, and they hold the bundled daemon to the sha256 that call recorded. Never export `TAURI_ENV_*`, and read a stage's profile in its provenance file (`profile`, `profile_from`).

After editing daemon code, the next `tauri dev` rebuilds and re-stages it on its own. Stop any daemon an earlier session left running too — it is detached, and the app reuses a live one rather than spawning the new binary.

To skip the build during development, `OPENALPACA_SIDECAR_REUSE=1 bun run tauri dev` (the same as `--reuse` by hand): no cargo call and, run by Tauri, no toolchain command at all; the staged copy is kept only when its sha256 matches its `.sha256` and its provenance file names that sha256, this run's profile and this run's triple (a release stage, or one for another triple, is not kept for a dev build); otherwise the script exits 1 and says to run without it. The variable is how `beforeDevCommand` — a plain command string, which Tauri's config gives no conditional for — is told; a release never reuses (`--reuse` in a release build, `tauri build`'s or `--release`, is refused). `--dry-run` prints the resolved target dir and the paths and builds nothing. The daemon builds into whatever cargo resolves at the workspace root (`target/` by default). The shell builds into `target/gui`: `src-tauri/.cargo/config.toml` sets it for `tauri dev` and `tauri build`, which run cargo from `src-tauri/` (the app bundles land under `target/gui/release/bundle/`, or `target/gui/debug/bundle/` for `tauri build --debug`), and a `cargo check -p openalpaca_gui` from the root must be run with `CARGO_TARGET_DIR=target/gui` by hand — because tauri-build copies the staged sidecar to `<target dir>/<profile>/openalpacad`, which in a shared target dir is the path the daemon's own build writes.

Run it by hand with `bun run prepare:sidecar` (dev, for the host) or `bun run prepare:sidecar:release`; `--target <triple>` builds for another triple — cargo writes `<target dir>/<triple>/<profile>/openalpacad`, staged as `openalpacad-<triple>` — and the hook of `tauri build --target <triple>` does the same. `tauri.conf.json` declares `bundle.externalBin: ["bin/openalpacad"]`, so the daemon ships inside the app bundle.

### Before you push: the four gates

There is no remote CI: run these four locally, in this order.

```bash
bun run check
bun run test
bun run format:check
bun run build
```

**`check` is not `build`.** `check` is `tsc --noEmit` over the two tsconfigs. `build` is `tsc -b` followed by `vite build` — a different compiler mode plus the bundler — so it can fail where `check` passed (a bad dynamic import, a Tailwind token typo). A green `check` does not mean a green `build`.

`format:check` covers the Markdown here too (`README.md`, `API_MAP.md`, `DESIGN_SPEC.md`). Run `bun run format` after editing any of them.

## The two contracts

Everything in `src/` is written against two checked-in documents. Read the relevant section before changing a surface.

- **[`DESIGN_SPEC.md`](DESIGN_SPEC.md)** — §1 tokens (§1.9 is the Tailwind `@theme` block that `src/styles.css` carries), §2 layout skeleton, §3 component inventory (3.1–3.36), §4 interaction spec (state machine, handlers, the ordered Escape ladder), §5 views (§5.6 lists what the design only hints at, such as the composer's `Attach`), §6 assets, §7 backend wiring, §8 implementation notes. Fractional font sizes (9.5 / 10.5 / 11.5 / 12.5 / 13.5 / 14.5 px) are load-bearing tokens — never round them to Tailwind defaults.
- **[`API_MAP.md`](API_MAP.md)** — §1 connection and auth (`discovery.json` → Tauri commands → `Bearer` / `?token=`), §2 endpoint map per view, §3 the gap list and how each gap closed, §4 the streaming contract (SSE lifecycle + WebSocket), §5 notes for the implementer (error envelopes among them).

### No mock data, ever

The GUI renders what the daemon serves and nothing else. When the design shows a surface no route backs, the view shows the design's own empty-state copy plus a muted note naming what is missing — never placeholder rows that look like data.

`src/lib/unavailable.ts` is the single registry of those surfaces. Two entries are left:

| Gap      | Surface                                    | What is missing                                                                                                                         |
| -------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `GAP-17` | Settings → Connectors, `Connect service`   | No route adds a connector; connectors are compiled into the daemon                                                                      |
| `GAP-20` | Settings → Agents, the per-template toggle | No route writes a template's switch: a file in `config/agents` saying `disabled: true` switches it off, and the toggle cannot write one |

Each entry in `GAPS` carries a label, the missing API, a proposed endpoint and the surface it blocks. `gapNote(gap)` is the sentence a view prints, and it is read at the point of use — `CONNECTOR_ADD_NOTE` in `hooks/useConnectors.ts`, `TEMPLATE_TOGGLE_NOTE` in `hooks/useAgents.ts`. `Availability<T>` is the result type for an adapter whose route does not exist yet.

If you add a surface whose route does not exist, add a registry entry and render its note. Closing a gap is daemon work; when the route lands, the entry goes away. API_MAP §3 records how every earlier gap closed.

## Architecture

### Tauri shell (`src-tauri/src/lib.rs`)

Four commands. The first two return `{ baseUrl, token, instanceId, version, protocol, daemonPath, note }`:

- `ensure_daemon_running` — the boot path (Q04, `src-tauri/src/reuse.rs`). It reads `discovery.json`, asks the daemon it names `GET /v1/health` (a hand-written request, 300 ms per address) and judges what answers with `decide_reuse` (`openalpaca_app_support::protocol`): the file's daemon in this shell's protocol is used as-is — with `note` naming both versions when it is another version — even when the file's own 24 h expiry has lapsed (a running daemon renews its token every 12 hours, T21, so that is a daemon that is hung or built before the renewal); one of an older protocol the shell still supports is used with `note`; one of another protocol is refused `mismatch`, nothing stopped or started (its way out `openalpaca daemon stop`, then Reconnect; for a discovery file another build wrote, which this build's `daemon stop` cannot read, that build's `openalpaca` or `kill <pid>`, then Reconnect — 123-7 (b)); one whose pid is a live `openalpacad` but whose health is silent is answered `starting` at once (the window asks again every second), and `still_starting` with the log's tail once 45 s (`protocol::STARTING_BUDGET`) have passed since the first silent look — never spawned over. Only with no live daemon named does the shell spawn the `openalpacad` beside the app's canonical path (refused, naming the path, when it is absent; no `PATH` fallback) and wait, judging the daemon the file then names — the CLI's, if it took the lock first — the same way: one up but silent answers `starting` at once (Q04-VERDICT), and the next asks go on with the spawn rather than spawning again. A stale file left by a crashed daemon therefore never gets returned. A spawned daemon that names no live daemon within 5 s, or dies while the wait goes on, is reported with the end of what this spawn wrote to `daemon.log` (up to 40 lines), or with the fact that it wrote nothing. The `still_starting` report ends with the way out (`openalpaca daemon stop`, then Reconnect), and `gui.log` has one line for each change of what a window is told — starting, still starting, a reuse, a mismatch (this command's or `get_connection_info`'s: one record per window), the sidecar missing; a failed start writes no verdict line — every `spawn_failed` but the sidecar missing (also of that kind, and logged): the spawn refused, no live daemon named within 5 s, or the one named gone.
- `get_connection_info` — the reconnect path, and the one a request refused `401` takes (`lib/http.ts` reads the connection again once and sends the request again when the daemon has rotated its token, T21); the window also takes it once its cache is an hour old by the wall clock, looking once a minute and when it is shown or focused again (`keepConnectionFresh`, TOKEN-REREAD), so a URL built from the cache carries a token the daemon honours, but for up to a minute after a sleep longer than the token's remaining life, as little as about eleven hours (twelve less the cache's age, an hour and a minute at most while its reads succeed). It reads `discovery.json` and rejects it if the token has expired, and (Q04) refuses `mismatch` when the file states a protocol this app does not work with and its pid is a live `openalpacad`, so the reconnect ladder parks on it too. It asks no health. That `mismatch` is the asking window's verdict, by the webview's label, in the record `ensure_daemon_running` keeps (LADDER-LINE): one `gui.log` line, the same as that command's mismatch line (the pid, version and protocol; no token, log line or path), when it changes what the window was last told, and none when asked again or when `ensure_daemon_running` already logged it — whichever read reaches it: the ladder's rung, a `401`'s re-read or the hourly freshness read. Its answer is the window's verdict too, whichever read asked it (119-1 (b), `reuse::ladder_answer`): one line naming the reconnect ladder (the pid, version and protocol the file states, and that its health was not asked), so a mismatch the window was told is not left its last line once it connects, and none when the window's last verdict is already a reuse of that pid by either command, or asked again; `ensure_daemon_running`'s reuse after it still logs its own line. Its other refusals record and log nothing.
- `read_daemon_log_tail(lines)` — the last `lines` lines of `state/logs/daemon.log`, `""` when there is none. It reads the file directly, so it answers when nothing serves `/v1/*`; it backs Settings → Connection's `Show daemon log`.
- `await_daemon_stopped` — after the webview has asked the daemon to shut down (`POST /v1/command`), waits up to 15 s for its process to exit and then for its singleton lock to be free, and returns `{ outcome, pid, waitedMs }` (`outcome`: `not_running`, `stopped`, `lock_still_held` or `still_alive`). It signals nothing: the shell never kills a process.

Spawning, in detail:

- The binary is the `openalpacad` next to the GUI executable's canonical path (Q04, D7 (a): `std::env::current_exe()` through `std::fs::canonicalize`, so a symlinked app or folder above it leads to the real one). Without it every build fails with an "incorrectly installed" error naming the path it looked at, before it touches the store or the log; nothing on `PATH` is tried.
- The shell creates `~/.openalpaca/` and `~/.openalpaca/config/` first (`paths::ensure_home_store`, `paths::ensure_runtime_config_dir`, of `openalpaca_app_support`). The daemon ignores an `OPENALPACA_CONFIG_DIR` that does not exist, so the directory has to be there before the spawn.
- The child runs with its working directory at the store root and `OPENALPACA_CONFIG_DIR` set to that config directory. Its stdin is null; its stdout and stderr are appended to `state/logs/daemon.log` — the file `openalpaca daemon start` writes, rotated the same way (16 MB, three older generations) — and it is started with `paths::MANAGED_LOG_ENV` set, so `GET /v1/status` reports that file as its `log_path` (T30). It is detached (`setsid` on Unix, `DETACHED_PROCESS` on Windows), so it outlives the app; on Unix a thread waits on it so that it is reaped when it exits.
- Its `PATH` (Q21, `src-tauri/src/login_path.rs`) is the account's login shell's: at start `run()` starts a thread that looks up the shell the user database names and runs it — zsh and bash as `-i -l -c`, any other as `-l -c` (LOGIN-CAPTURE) — printing a start marker, `/usr/bin/env -0`, an end marker, in a session and process group of its own killed once the shell exits with status 0 or at a 3 s deadline (run without a Terminal tab's `TERM_SESSION_ID`), and keeps `PATH` alone from between the markers; a zsh or bash whose interactive run ends (exits, or is replaced by `exec`) before it prints the start marker is run once more as `-l -c` in the time left of the same deadline, its `PATH` then announced as `login-shell-noninteractive` (CAPTURE-RETRY, `tasks/pending-decisions.md` §1 _Rev 99_ (2)); the spawn waits for that capture at most until the deadline. When it fails (no shell, a non-zero exit, no markers, no `PATH`, more than 1 MiB of output, the deadline) the daemon gets the fallback list, `/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin` and `~/.cargo/bin`, until the app is opened again. `OPENALPACA_PATH_SOURCE` (`paths::PATH_SOURCE_ENV`) tells the daemon the source and the capture's milliseconds, which it logs in one boot line and then removes from its environment; `gui.log` has the same two, and `ensure_daemon_running` and `get_connection_info` answer them as `daemonPath` for a daemon this run spawned, every one remembered by its `pid` (Settings → Connection) — never the `PATH` itself. Beside `PATH` it gets only the variables `config/daemon.toml`'s `[daemon.env] passthrough_keys` lists (N-DAEMON-2; names only, empty by default, never an `OPENALPACA_` name), each set from the login shell's environment when that exports it, read with the capture when the app starts, and named — never valued — in `gui.log`, the boot line and `daemonPath.passedKeys`. Every other variable is still the app's own: launchd's minimal environment for an app opened from the Finder or the Dock, a terminal's whole environment for one started from it. An app started from a terminal (`bun run tauri dev`) passes the login shell's `PATH` too, not the terminal's; a folder only `~/.bashrc` adds is missing for its daemon unless `~/.bash_profile` sources it, an interactive profile that waits past the deadline gives the fallback list, and a csh or tcsh login shell refuses `-l -c` and always gives the fallback list (`tasks/pending-decisions.md` §1 _Rev 91_).

The shell's log (Q14) is `state/logs/gui.log`, never `~/Library/Logs`: at start `run()` rotates it under `daemon.log`'s caps, opens it to append and installs a `tracing-subscriber` writing it without colour (`RUST_LOG`, else `info`), which also takes Tauri's `log` records; a failure to open it goes to stderr and the app runs on. A panic hook writes a panic to it as one line, straight to the file, then runs the hook before it. Start-up marks go to it under the target `openalpaca_gui::startup` — `t0` (the shell's start) and `page_load_started` / `page_load_finished` from `Builder::on_page_load`, each with `elapsed_ms` since T0 and the page's origin, never its path. On macOS `Builder::on_web_content_process_terminate` logs a line and reloads the window, at most three times within 60 s (RELOAD-BOUND, `ReloadBound`, the hook's own, by the webview's label; only a reload performed counts, on a monotonic clock); a fourth end inside that span is not reloaded: it writes one `ERROR` line saying so in place of the reloading one, and a native dialog (`tauri-plugin-dialog`'s message dialog, shown by the shell, so no capability is needed) offers `Reload` or `Quit` (RELOAD-DIALOG): `Reload` reloads once and counts against the bound from the click, `Quit` exits the app, and so does an end of the dialog that is not a click (the plugin reads it as the second button); one dialog per window at a time, an end while it is open a `WARN` line and nothing more, and nothing answers on a timer. No command is added: the webview's own marks reach a log through an instrumented build or the console. `openalpaca gui start`'s dev launch appends `bun run tauri dev`'s output to `gui-dev.log`.

The webview never reads `discovery.json` itself. The four are called by `src/lib/host/tauri.ts` (TauriHost, the app's host; `lib/host/answer.ts` judges every answer and refusal); `src/lib/connection.ts` calls them through the host, caches the connection info the first two return, and treats a changed `instanceId` as a daemon restart: every id the client holds is dead, so it re-bootstraps and drops all server-derived state. In the dev-server mode above the dev server, not the webview, reads `discovery.json`. `Reveal in Finder` (`Show in folder` off macOS) is no shell command since Q06: `src/lib/reveal.ts` sends the artifact's id to the daemon's `POST /v1/files/{id}/reveal`, which checks the file and shows it in its folder itself, answering no path.

### Frontend (`src/`)

```
src/
  App.tsx                # the frame: providers, rail, view switch, overlays, global keys
  main.tsx               # fonts, styles, React root
  styles.css             # the @theme token block (DESIGN_SPEC §1.9)
  lib/
    connection.ts        # discovery → base URL + token; bootstrap and refresh
    host/                # the HostBridge: TauriHost, DevServerHost, FixtureHost, the shared answer check
    http.ts              # fetch wrapper, ApiError, Bearer auth, the error envelopes
    chat-stream.ts       # the SSE state machine (API_MAP §4.1)
    events.ts            # the /v1/events WebSocket client + ServerEvent union
    query-client.ts      # QueryClient + the event → cache invalidation map
    query-provider.tsx   # mounts the cache and opens the socket
    query-keys.ts        # one key namespace per domain
    time.ts              # the one parser for daemon timestamps
    workspace-header.ts  # x-workspace-path encoding
    unavailable.ts       # the gap registry and Availability<T>
    api/                 # one REST client module per daemon resource
  hooks/                 # TanStack Query hooks over lib/api
  stores/
    ui.ts                # view, density, panes, overlays, the pin cache, the Escape ladder
    confirmation.ts      # the pending tool confirmation, published out of chat
    project.ts           # the chosen project path (sent as x-workspace-path)
    session.ts           # which conversation the composer addresses
    pane-widths.ts       # persisted column widths
  components/
    shell/               # AppShell, NavRail, Resizer, useGlobalKeys, pane-fit
    ui/                  # design-system primitives: Button, Badge, Tab, StatusDot, LaneBar, FileBadge, Toast, …
    chat/                # composer, attachment chips, transcript rows, prose parser, file panel
    work/                # WorkPane, run cards, diff view, the seven artifact renderers
    overlays/            # command palette, toast host, shortcut bindings
  views/                 # chat/, work/, library/, settings/ — one folder per view
```

**Data flow.** `QueryProvider` mounts the cache _and_ the daemon socket. Live `ServerEvent` frames map onto query keys through `invalidationKeysFor` (`lib/query-client.ts`), so most views follow the daemon without polling. The socket is best-effort — the daemon drops frames for a lagged subscriber and never replays — so a reconnect, a first open that a failed start came before (a query that asked while the daemon was starting may be in error: one refused `starting` keeps asking a second apart, `shouldRetry` and `retryDelay`, and shows loading, but past the shell's 45 s budget `still_starting` ends it, as any other failure ends one after its two retries), or a changed `instance_id` fires a resync signal that invalidates everything. The socket is also **daemon-wide**: it carries every lane's frames, so a consumer filters on the lane, run or stream a frame names before acting on it.

**One socket.** `daemonEvents.connect()` may be called twice in a row (React StrictMode mounts, cleans up and mounts again; so do two quick Reconnect clicks). A generation counter on the client makes the superseded attempt a no-op, so there is never a second, unreachable socket delivering every frame twice.

**Shared seams.** The chat aside is one slot with two modes: `components/work/WorkPane` in work mode, `views/chat/FilePanelSlot` in file mode. The artifact renderers (`components/work/preview`) and the diff view (`components/work/DiffView`) are shared between the chat file panel (`size="compact"`) and the Library detail (`size="full"`) — there is exactly one implementation of each.

**Views are swapped, not stacked.** `App.tsx` renders one lazy view at a time, so leaving the chat view unmounts it and everything it held in `useState`. State that must outlive a trip to the Library lives in a store.

**Narrow windows.** The window's minimum is 1000 × 640. Below the width its columns need, the chat view collapses its side columns — the conversation list first, then the aside (`components/shell/pane-fit.ts`). It only collapses; an explicit expand stands until the next resize.

**Keyboard.** `App.tsx` owns the whole global surface, once: `useGlobalKeys` binds ⌘K and the strictly ordered Escape ladder (palette → artifact picker → file panel → deny the pending tool call), one step per fresh press — a held key's repeats and an input method's Escape take none, Escape in the conversation-title field only cancels the rename, and the deny is bound to the request pending at the keypress; Enter is not bound: a pending approval's box takes the focus for each new request, and ↵ approves only from a focused Approve. `useCommandShortcuts` binds the palette's own shortcuts off the same catalogue the palette draws (`useCommandCatalog`). The chat lane publishes its pending confirmation through `stores/confirmation`, which is what lets the key ladder, the palette's `Approve` row and the rail's blocked lane bar all read one source.

**Timestamps.** The daemon sends both RFC 3339 stamps and SQLite's zone-less `YYYY-MM-DD HH:MM:SS`, which is UTC. Parse every daemon timestamp with `lib/time.ts`; `new Date()` reads the zone-less form as local time.

## A chat turn

`views/chat/useChatSession.ts` is the glue: history, the live turn, confirmations, run reports. `ChatView` stays a layout. The contracts below are worth knowing before you touch any of it.

### The stream and its terminal frame

`POST /v1/chat` answers `{ stream_id, lane_key, model_used }`; the client opens `GET /v1/chat/stream/{id}?token=…` as an `EventSource` at once. `lib/chat-stream.ts` is a pure reducer over the frames:

| Frame                    | Meaning                                                                                                                                                                                            |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `thinking`               | The turn started. Never rewinds a stream that already has deltas.                                                                                                                                  |
| `delta`                  | The provider's own tokens, as they arrive. A live preview only.                                                                                                                                    |
| `reasoning`              | The model thinking out loud. Shown in the thinking indicator, capped to its last 4 000 characters.                                                                                                 |
| `confirmation_requested` | A tool call needs approval. Can arrive at any point and does not end the stream.                                                                                                                   |
| `confirmation_resolved`  | That prompt is over — answered, timed out or withdrawn.                                                                                                                                            |
| `done`                   | Terminal. Carries the full answer, the model that answered, token counts and the attachment lists.                                                                                                 |
| `error`                  | Two things arrive under this name. The daemon's frame has a JSON body and is terminal. `EventSource`'s own transport error has no data: the client lost the stream, the turn may still be running. |

Rules that follow from it:

- **`done.content` replaces the buffer.** The deltas of a multi-round turn do not add up to the answer (text written before a tool call streams too), and the daemon drops frames for a slow client. Render `state.content`, never your own concatenation.
- **Reasoning is never the answer.** It stays out of `content`, the daemon stores it nowhere, and history never replays it. It dies with the turn.
- **Close on the terminal frame.** The daemon forgets a stream 5 s after it ends and `EventSource` reconnects by itself, so a stream left open comes back as a 404.
- **After a terminal frame the answer is frozen, the confirmations are not.** A background run raises its prompt minutes after the turn that started it went `done`, so `pendingConfirmations` stays live until the conversation changes.
- **A turn never ends empty.** When the model wrote no text, `done.content` is a sentence from the daemon saying why. Render it like any answer. A turn that failed outright ends with `error` instead, and its `message` is the sentence to show.
- `done.model` reports what actually answered (the literal `default` when the turn reports no model). `model_used` on the POST is only a prediction, made before the turn ran.
- `done.delegation` is a workflow the turn started. `done.attachments_skipped` lists files the model never received, each with the daemon's reason.

The composer's model is seeded from `GET /v1/status` → `llm.effective_default_model`, not from the configured default (`views/chat/chat-model.ts`). A send that names a model the daemon cannot route is refused with `400 UNKNOWN_MODEL`, so the view holds a routable id or sends no `model` at all. Never hard-code a model id.

### Attaching files

`Attach` is a ghost button left of the model button. It opens a hidden `<input type="file" multiple>`, which needs no Tauri plugin and no capability. Pasting a file and dropping one on the composer take the same path; the drop works because `tauri.conf.json` sets `dragDropEnabled: false`, so the webview sees ordinary HTML drag events.

- `components/chat/attachments.ts` is the pure half: the chip state machine (`uploading` → `ready` or `failed`, no retry) and the cap.
- `views/chat/useComposerAttachments.ts` is the moving half: the upload, the refusal, the `file_id → filename` table.
- `components/chat/Composer.tsx` only renders what it is handed.

How a chip behaves:

1. A file uploads the moment it is picked, through `uploadFile` in `lib/api/files.ts` (`POST /v1/files/upload`, multipart, the normal authenticated fetch plus the `x-workspace-path` header).
2. A refusal is shown as the daemon's own sentence. A failed chip never travels.
3. Send is off while any upload is in flight.
4. Only `ready` chips reach `POST /v1/chat`, as `attachments: [{ file_id }]`.
5. The cap is 10 files a turn. It mirrors the daemon's default, which the daemon serves nowhere; the daemon is still the authority and refuses a turn over its own limit.
6. Chips clear once the daemon accepts the turn, and when the conversation changes. A refused send keeps them.

After the turn, `done.attachments_skipped` becomes a muted "Not sent to the model" note under the answer (`SkippedAttachmentsNote`). It is live-only, because nothing persists a skip. A stored user turn gets its file cards back from the row's `content_json` parts; `GET /v1/chat/history` has no `attachments` field.

The draft **text** is window-level on purpose. Only the chips belong to a conversation.

### Tool confirmations

A pending confirmation blocks the composer: the textarea is not rendered and the approval bar takes its place. Because that state is modal, the view never trusts one signal to raise or to clear it.

A prompt reaches the view three ways:

- the turn's own SSE `confirmation_requested` frame,
- the WebSocket `tool_confirmation_requested` frame, which adds `agent_id`, `lane_key`, `task_id` and `stream_id`,
- `GET /v1/chat/confirmations`, a snapshot of what is pending now. It seeds cards after a reload or a reconnect, and it is polled every 10 s while a card is up and every 30 s otherwise.

`confirmationBelongsHere` decides whether a prompt is this window's: it is this stream's, or it belongs to a run this lane started, or its lane is this one (a prompt with no lane is kept, since prompts raised inside a workflow carry none). Answering a foreign prompt with `Always allow` would widen someone else's run, so this filter is not optional.

A card is retired on any of three signals:

1. **The resolved frame.** `tool_confirmation_resolved` carries `approved`, `denied`, `timed_out` or `cancelled`. A timeout leaves a `Timed out` row saying the tool did not run.
2. **The snapshot no longer lists it.** Absence counts only after the card has been on screen for 2 s (`SNAPSHOT_SETTLE_GRACE_MS`), because a prompt raised while the GET was in flight is legitimately missing from its answer.
3. **The turn's terminal frame — main-loop prompts only.** A main-loop tool call blocks the loop, so a daemon-sent `done` or `error` means the daemon has stopped waiting. It retires only cards stamped with the stream that just ended: the `{owner}:gui` lane is shared, so another client's prompt looks the same. A card with a `task_id` belongs to a run and is left to that run's own `task_status`. A transport error is not a terminal frame.

Answering is `POST /v1/chat/confirmations/{request_id}`. `Always allow` sends `approval_scope: "entire_tool"`. The daemon then stops asking about that tool, whatever its arguments, inside the sandbox that raised the prompt. Each main-loop turn, each lead run and each subagent builds its own sandbox, so the approval lasts for the rest of that turn or that agent's run. It is not a saved allowlist.

Where the state lives:

| State                                        | Home                                                                                       | Lifetime                                                                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Pending cards                                | `pendingConfirmations` in the stream state (`lib/chat-stream.ts`, held by `useChatStream`) | until resolved, or the conversation changes; lost with the chat view and seeded again from the snapshot when it mounts |
| The one confirmation other surfaces react to | `stores/confirmation.ts`                                                                   | published while `ChatView` is mounted and blocked                                                                      |
| `Approved` / `Denied` / `Timed out` rows     | `views/chat/resolution-store.ts`                                                           | the window's life; cleared when the conversation changes and on reload                                                 |
| Run-report and written-file cards            | `useState` in `useChatSession`                                                             | die with the chat view, by decision — the completion message is in history                                             |

An `Approved` row reads "waiting" until the matching `tool_executed` frame arrives. The match is on the tool name **and** the `agent_id` / `task_id` pair, not the name alone, because the socket carries every run's tools. The card names the blocked agent from `GET /v1/agent-templates`, so it reads the same live and after a reload; the main loop's id is `orchestrator`, which is in no template list, and is shown under the assistant's own name.

### The transcript's text

The chat transcript does not run a markdown pipeline. `components/chat/prose.ts` is a small parser over a fixed vocabulary, and `MessageBody` maps its output to elements:

- fenced code (with a language label), `#`–`####` headings, thematic breaks, pipe tables, one level of `>` blockquote,
- paragraphs, ordered and unordered lists (an ordered list starts at its own first number),
- inline code, `**bold**` and `*italic*`, including emphasis wrapped around a code span.

There is no HTML in it, so there is nothing to sanitise. Links and images are plain text. `_underscores_` are deliberately not emphasis, because identifiers such as `task_id` are ordinary words here. The parser runs on every delta and never throws: an unclosed fence is already a code block, and a table whose delimiter row has not arrived is still a paragraph.

A **user** row's text is the message's `content`, never `display_text`. For a turn that carried files, `display_text` ends in an `[Attachments: …]` suffix the daemon builds for clients that can only print a string; this client draws the file cards instead.

## Security

- Strict CSP (`tauri.conf.json`): `connect-src` is limited to `'self'` plus localhost HTTP/WS — the webview can only reach a local daemon. `img-src` adds `data:`, `blob:` and localhost, which is how artifact images load. There is no `font-src`, hence self-hosted fonts.
- Native drag-and-drop is disabled (`dragDropEnabled: false`) so the webview handles file drops itself.
- One Tauri plugin is enabled: `dialog`. The capability file (`src-tauri/capabilities/default.json`) grants `core:default` and `dialog:default` and nothing else. There is no `fs` plugin — files reach the daemon over HTTP. The dialog is used for the directory picker in Settings → Extensions, and the form falls back to a text field when there is no Tauri shell.
- Artifact markdown is rendered through `marked` and sanitised with DOMPurify before it reaches the DOM (`components/work/preview/DocumentPreview.tsx`). HTML and SVG artifacts are shown **as source**, by choice: `MediaPreview.tsx` has a sanitising `HtmlPreview`, but no caller passes it markup today.
- `EventSource`, `WebSocket` and `<img>` cannot set headers, so the chat stream, `/v1/events` and the artifact content URLs take the token as `?token=`. Every other request uses `Authorization: Bearer`.

## Files and paths

- `~/.openalpaca/state/discovery.json` — daemon base URL, bearer token, instance id. Read by the Rust shell, never by the webview; in the dev-server mode the dev server reads the store's `state/discovery.json` and `state/logs/daemon.log` instead, under `OPENALPACA_HOME_STORE` only.
- `~/.openalpaca/config/` — created by the shell and passed to a daemon it spawns as `OPENALPACA_CONFIG_DIR`.
- `OPENALPACA_HOME_STORE` (absolute path) moves the whole root, for the shell and the daemon alike. Without it the root is `~/.openalpaca`, and a relative `HOME` is no home: the store is refused ("Failed to determine the home directory"). The dev server's dev-server mode requires it set and absolute, with no fallback to `~/.openalpaca`.
- Dev server: port 1420, strict (`tauri.conf.json` `devUrl` points at it); `src-tauri/` is excluded from the watcher. `VITE_OPENALPACA_HOST` (`fixture` or `dev-server`, with `OPENALPACA_HOME_STORE` for the latter) picks the browser's host, as above.
- Per-machine `localStorage` key: `oa-pane-widths` — the resizable column widths.
- Per-served-store `localStorage` keys, named by the store's root (`GET /v1/status`'s `home_root`) and read once the daemon has said which store it serves:
  - `oa-project:<root>` — the chosen project's root and id, as JSON; the window follows a project re-pointed elsewhere by its id.
  - `oa-pins:<root>` — a **cache** of artifact pins. The pin itself is daemon state (`PUT /v1/artifacts/{id}/pin`); every server answer overwrites the cache.
  - The bare `oa-project` and `oa-pins` an earlier build wrote are left unread.

## Tests

```bash
bun run test
```

Vitest with the jsdom environment. `vitest.setup.ts` loads `@testing-library/jest-dom`, tells React it runs under `act` (Vitest provides no globals here: each test file imports what it uses, such as `describe`, `it`, `expect` and `vi`, from `vitest`), sets a 1600 × 1000 window and puts FixtureHost back at its start, unanswered, before each test; jsdom's default 1024 px is a _narrow_ window here and would collapse the chat columns. A test about a narrow window sets `window.innerWidth` itself.

The suite runs as two Vitest projects: `tz-forks` runs the two time-zone suites (`src/lib/time.test.ts`, `src/views/chat/transcript-model.test.ts`) in child processes, and `threads` runs every other file in worker threads. A worker thread gets its own copy of the environment, so the `TZ` those two suites set at runtime would not change its time zone.

The suite covers logic, not pixel styling: the SSE and WebSocket state machines, the event → cache map, the prose parser, the attachment and confirmation rules, the routing and formatting helpers, the Escape ladder and command catalogue. View-level integration tests double only the two transports (`fetch`, `EventSource`) and the shell's discovery command, answered through FixtureHost — so request bodies are asserted on the wire rather than on a spy. The dev server's plugin has its tests beside it (`scripts/*.test.ts`).
