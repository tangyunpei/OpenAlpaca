# OpenAlpaca GUI — Design Implementation Spec

**Source:** Claude Design canvas export `OpenAlpaca.dc.html` — a single 1440 × 900 artboard with a `<script type="text/x-dc">` logic block.
**Target stack:** Tauri 2 + React 19 + TypeScript 7 + Tailwind 4 + bun/Vite.
**Status:** This document is the contract. It is complete enough to implement pixel-accurately without opening the design file.
**Revision:** rev 49, 2026-12-01 — N-GUI-3b (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11; Astra's decisions of 2026-12-01 under the owner's delegation): one action per fresh press of Escape — a held key's repeats and an input method's Escape take no step, Escape in the conversation-title field only cancels the rename, and the deny is bound to the request pending at the keypress; the command palette's `Approve` row is highlighted only by a key (↓, ↑, Home, End), bound to its request, or run by a click — opening the palette, typing, its arriving and the pointer never highlight it, and a held ↵'s repeat never runs it; the ↵ that confirms an input method's text runs no palette row, and its other keys move no highlight; no new token or variant. Rev 48 (2026-12-01): N-GUI-3 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11; Astra's decisions of 2026-12-01 under the owner's delegation; the owner's ruling of 2026-11-21): no window binding answers Enter; a pending approval's box takes the keyboard focus for each new head request, waiting while the palette is open or a field holds the focus, and closing the palette while it waits gives the field the palette interrupted its focus back; Enter approves only from a focused Approve; the palette's highlight belongs to a row and its target; no new token or variant. Rev 47 (2026-12-01): N-GUI-1 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11; Astra's decisions of 2026-12-01 under the owner's delegation): the window keeps the chosen project and the artifact pins per served store; Send and Enter wait while the window first reads which store the daemon serves, and a read that fails is said in one line; no new token or variant. Rev 46 (2026-11-23): Q07 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11): §7's shipped note says where the Tauri commands are called from now, `src/lib/host/tauri.ts` (TauriHost, one of the GUI's three hosts); no surface changed. Rev 45 (2026-11-23): M09 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11): §1.7, §1.8 and §1.9 show the stylesheet in Tailwind v4's own forms — the `oaP` keyframe and its two timings in `@theme` (`--animate-pulse-oa`, `--animate-pulse-oa-fast`), the scrollbar rules as `@utility sc` — with every value and every compiled declaration unchanged; no surface changed. Rev 44 (2026-11-21): STOP-WAIT (`tasks/deps-upgrade/programme-plan.md` §3.3; the owner's ruling of 2026-11-21): §3.32's `StopDaemonDialog` first paragraph reads "Everything OpenAlpaca is doing stops within a few seconds. Nothing is finished first, except a file attachment whose text is being read: it gets up to about ten seconds to finish.", since a daemon stop now waits for a running extraction until a second before its window ends; no new token or variant. Rev 43 (2026-11-18): N-PLUG-3 (`tasks/deps-upgrade/programme-plan.md` §3.3): §5.4's consent row ends with one fixed line saying what approving grants; no new token or variant. Rev 42 (2026-11-18): a review fix to Q06: §3.31's rev 30 note on `Reveal in Finder` names the daemon's check and its `409 REVEAL_REFUSED` / `410 ARTIFACT_PROJECT_MISSING`, not the shell's; no surface changed. Rev 41 (2026-11-18): Q06 (`tasks/deps-upgrade/programme-plan.md` §3.3): `Reveal in Finder` asks the daemon's `POST /v1/files/{id}/reveal` by the file's id, and the shell's `reveal_path` command is gone; the buttons, their places and the toasts are unchanged; no new token or variant. Rev 40 (2026-11-16): CAPTURE-RETRY (`tasks/deps-upgrade/programme-plan.md` §3.3; `tasks/pending-decisions.md` §1 _Rev 99_ (2)): the PATH line gains a third sentence, for a daemon whose `PATH` the login shell gave on its second run, as a login shell without `-i`, after its interactive run ended before it printed its environment (`daemonPath.source` `login-shell-noninteractive`); no new token or variant. Rev 39 (2026-11-16): Q04 (`tasks/deps-upgrade/programme-plan.md` §3.3): the rail's `ConnectionRow` reads `daemon is starting` (gold) and `version mismatch` (red); Settings → Connection's status card is titled `Daemon is starting` or `Daemon version mismatch` with the shell's sentence in its reason block, and carries the shell's note on a daemon of another version or an older protocol as a `GapNote`; no new token or variant. Rev 38 (2026-11-15): the review of step 4's commits (`tasks/deps-upgrade/programme-plan.md` §3.3, rev 1.57): rev 37's revision-log bullet, which T21 left out, is added; nothing drawn changes. Rev 37 (2026-11-15): T21 (`tasks/deps-upgrade/programme-plan.md` §3.3): the daemon rotates its token while it runs, so an HTTP call refused `401` reads the connection again (`get_connection_info`, once for every call refused together) and is sent once more when the same `instanceId` names another token (§ connection plumbing, item 3); nothing drawn changes. Rev 36 (2026-11-15): N-DAEMON-2 (`tasks/deps-upgrade/programme-plan.md` §3.3): the PATH line names, after its sentence, the variables passed beside the `PATH` because `daemon.toml`'s `[daemon.env] passthrough_keys` lists them — `Also passed from your login shell, as daemon.toml's [daemon.env] passthrough_keys lists: <names>.` — never their values; no change when none was passed. Rev 35 (2026-11-15): Q21 (`tasks/deps-upgrade/programme-plan.md` §3.3): Settings → Connection's status card gains a faint mono line saying where the `PATH` of a daemon this app spawned came from — the login shell's, read when the app started, or the app's fallback list and why — with the capture's milliseconds, never the `PATH`; no line for another daemon or while stopped. Rev 34 (2026-11-07): C5 (`tasks/subagent-brief-design.md` §2.7 R-4): §5.4's Agents rows carry one source tag each — `Built in`, `Yours`, `Yours · replaces built-in`, `Plugin · <id>`, `Withheld` (warn tone) or rev 33's `Switched off` — and a line under the description for each of the row's `warnings` and `not_used` entries. Rev 33 (2026-11-07): C3a (`tasks/subagent-brief-design.md` §2.4 L-4a, §7 O-1 (b)): §5.4's Agents rows draw a template a file in `config/agents` switches off with a neutral `Switched off` tag, the file's path as the row's description (`Switched off by <path>`), and its switch off — still not a control (GAP-20). Rev 32 (2026-11-06): PAUSE-OFF: §3.19's live action bar offers no `Pause` until a later design, since the daemon refuses `pause` on every surface (a pause never stopped a run's work); the slot keeps `Resume` on a paused run and `Start now` on a queued one. Rev 31 (2026-10-10): Storage design Stage 2's final fix wave, recorded as built: the Results side and Work's `Written in the project` also list a file the daemon marked missing — the Library's row tagged `missing` until a read finds it again, Work's rows with no tag; a missing project's file is refused with the `ARTIFACT_PROJECT_MISSING` sentence on Preview, Open and Export (the daemon's) and on Reveal (the shell's own check, the same sentence); Open is decided again on what a result file or a by-product resolves to, opens a by-product only inside its folder in the store, and answers a file no longer there `410 ARTIFACT_GONE`; a marked result image that does not load, and a marked binary or too-large one, says the file could not be read the last time it was asked for, never that Export or Open opens it, and the image is tried again when its row comes back unmarked; a write or edit card names the file an in-project link leads to, and only a file `send` carries a preview; every name an agent chose is drawn escaped. Rev 30 (2026-10-10): Storage design Stage 2's app surfaces and card previews (§13, ST-12, ST-18, R34, R49): a file an agent writes into its project gets the `File written` card's `in the project` eyebrow with no version, the Library's `Results in the project` chip, a `project` tag and its project's name, Preview alone (no History or Diff) and `Open` only when the daemon says the kind opens; Work's detail lists it under `Written in the project`; `Reveal in Finder` admits a file under a registered project's root; and §3.14's daemon-authored preview is carried by four more tools (`shell_execute`, `file_write`, `file_edit`, `send`). The Projects list's `missing` also marks a root that no longer leads to itself (ST-23). §3.12 says what stands in for a result file's versions: the pre-edit copy in the conversation's log, and git's history only where the project is a repository. Rev 29 (2026-10-08): `RepointProjectDialog` counts a queued run as in flight: `Re-point` stays off, and the in-flight line is drawn, while a run is queued, running or paused there; a `WORKSPACE_EXISTS` for a path of another project's unfinished re-point names the restart that finishes it. Rev 28 (2026-10-08): the Project card keeps the project's id beside its root and follows a project re-pointed elsewhere, and its note says what to do when the root is in no project; `RepointProjectDialog` and `DeleteProjectDataDialog` refuse a count or a plan the daemon read as another project, `Re-point` stays off after a failed count, and a delete that did not finish says so. Rev 27 (2026-10-08): Settings → Connection's Project card keeps the root the daemon answered for `Use` and names the root the window's path resolves to; a Projects list (a `missing` tag, `Re-point…`, `Delete data…`) and its two dialogs are added beside `StopDaemonDialog`; the moved-project re-base offer is gone. Rev 26 (2026-10-03): §3.31's Library header draws the artifact's `summary`, when it is not blank, on one muted line between the name and the meta row. Rev 25 (2026-10-03): §3.31's Library header labels its open action `Open` and adds `Reveal in Finder` (`Show in folder` off macOS), drawn only inside the app's window; the `File written` card (§3.12's shipped note) and §3.23's file panel carry the same two actions. Rev 24 (2026-10-03): §3.14's cards are seeded on every entry into chat from a read made since the view opened, §3.15 gains a fourth label, `Not waiting`, and §4.4's Always-allow toast waits for the daemon's acceptance. Rev 23 (2026-10-02): §2.2's Working state card draws the state's `asked` list. Rev 22 (2026-10-02): §8.7's composer: on its own row the control cluster may shrink, so the model label elides further and `Send` stays inside the card. Rev 21 (2026-10-02): §5.7's list count is singular for one note. Rev 20 (2026-10-02): §7's _Notes used in this answer_ stays under the answer once history catches up: the stored row that replaces the live one keeps the `done` frame's notes (and its skipped files) while the view keeps the conversation. Rev 19 (2026-09-29): the continuity design (`tasks/memory-redesign/11-continuity-design.md` §5, owner decisions CQ-5 and CQ-7): §2.2 and §5.1 gain the aside's **Working state** card above the Work pane, the conversation column's `Start fresh`, and the transcript's _Continuing from_ line. Rev 18 (2026-09-27): §5.7's Suggestions card draws what else a suggestion changes (key, aliases, tags, validity) and gives no _Why_ for Alpaca's own; §3.14's preview is composed from the notes, never from the call's arguments, with a `Changes:` line. Rev 17 (2026-09-26): §3.14's shipped note names the escape's set as Unicode's classes and says that a letter a particular font draws blank is outside it. Rev 16 (2026-09-26) made §3.14's escape also draw every private-use code point. Rev 15 (2026-09-26) made §3.14's eyebrow draw the tool's name as written rather than in capitals, and a lone command step aside to JSON when a combining mark starts or ends it. Rev 14 (2026-09-26) made §3.14's escape also draw every code point Unicode has not assigned and a lone command step aside to JSON when it is empty or starts or ends with whitespace, and in §5.7 drew a candidate's table as its rows, one wrapping line each, drew and counted its aliases, tags and fact key under its text, and made the Suggestions card end a text the daemon served cut with how much the cut left out. Rev 13 (2026-09-26) made a candidate's table keep every cell of a row wider than its header (§5.7), a denied plugin's consent row name what `Approve` grants (§5.4), and §3.14's `memory_confirm` preview quote and count what the Suggestions card serves, its count line taking its bytes from the two texts. Rev 12 (2026-09-25) made the Memory view's decisions (§5.7: the Suggestions card, a Recently learned row, a candidate's detail) and Settings → Extensions' consent row (§5.4) show hidden characters as §3.14 does, with a count and wrapping, and §3.14's `memory_confirm` preview end with a line counting what it left out. Rev 11 (2026-09-25) made §3.14's escape also draw every space but a plain one in the arguments (it did only in the tool's and the agent's names) and U+FFFC everywhere, and its shipped note say a lone command steps aside to JSON for a C0 control character only. Rev 10 (2026-09-25) made §3.14's card wrap a run too long for its line instead of running past its edge, show a command holding a line break as JSON, and, with several prompts pending, outline the one the composer answers in red; §3.16a's bar, §3.19's run card and §3.33's Approve row say the request's hidden-character count beside the tool's name, and the bar and the row which of several prompts they answer. Rev 9 (2026-09-25) made §3.14's card show a hidden or invisible character in the tool name, the arguments and the agent's name as a styled `<U+XXXX>`, with a count under the arguments, and the other places that name a pending tool show it the same way. Rev 8 (2026-09-24) offered `Keep mine` beside a suggestion's `Replace` (§5.7). Rev 7 (2026-09-24) made the Suggestions card's labels follow who wrote each text (§5.7) and listed the suggestions route in §7. Rev 6 (2026-09-24) added Learning v2's **Suggestions** in the Memory view (§5.7): a learned change to a note the owner saved waits there for `Replace` or `Keep mine`, and a recently-learned replacement names the note it replaced. Rev 5 (2026-09-24) added the memory redesign's surfaces the design never drew: the **Memory** view as a fifth top-level view (§2.4a, §5.7), Settings → **Persona** as a ninth section (§5.4, §5.4b) and the transcript's "Notes used in this answer" (§5.7, §7), built to the existing tokens and the Library's shapes. Rev 4 (2026-09-22) added the daemon-lifecycle and first-run surfaces (§3.32 `StopDaemonDialog` and the stopped state, §3.35's `Danger ghost` label, §5.1 the first-run card, §5.4 / §5.4a the Connection stop control and the key form, §5.5's third overlay, §5.6's shipped notes). The design's own strings, tokens and layout are unchanged. See the [revision log](#revision-log) at the end.

> **Provenance note (security):** the design file was read as data. It contains no text directed at the implementer or at an AI agent — all prose inside it is UI copy for the mock (e.g. "Answer in the composer to continue", "hooked up to the daemon in the real build"). Nothing in it was treated as an instruction.

> **Canvas-runtime notes.** The export is not plain HTML. It uses a small template dialect that must be _translated_, not copied:
>
> - `{{ expr }}` — a value returned from the logic class's `renderVals()`. Many of these are **whole inline-style strings** computed in JS (e.g. `r.cardStyle`, `nav(on)`); those are the source of truth for conditional styling and are transcribed below as prop/variant tables.
> - `<sc-if value="{{ x }}">` — conditional render. `hint-placeholder-count` / `hint-placeholder-val` are **editor hints only**, not design content.
> - `<sc-for list="{{ xs }}" as="x">` — list render.
> - `style-hover="…"` — hover-state declarations. All are enumerated in §8.
> - `support.js` is the canvas harness (generated boilerplate); it carries no design information.

---

## 1. Design tokens

### 1.1 Fonts — WHAT THE DESIGN ACTUALLY USES

| Question                                                                                                | Answer                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fonts referenced in the markup                                                                          | **IBM Plex Sans** (weights 400, 500, 600) and **IBM Plex Mono** (weights 400, 500, 600), loaded from Google Fonts                                                                                                                                          |
| Exact link in the export                                                                                | `https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap`                                                                                                                               |
| `JetBrainsMono-Variable.woff2` / `SpaceGrotesk-Variable.woff2` (in the SvelteKit app's `static/fonts/`) | **NOT used.** Zero occurrences of "JetBrains" or "Space Grotesk" anywhere in the design. They were leftovers from the SvelteKit app being replaced and were deleted with it — `static/fonts/` no longer exists. Do not reintroduce them.                   |
| Usage split                                                                                             | `IBM Plex Mono` appears 149× (every metadata line, timestamp, ID, badge, pill, code block, table cell, log tag). `IBM Plex Sans` is the body default set once on `body` and once on the root artboard; everything else inherits via `font-family:inherit`. |

**Implementation requirement:** the app is a desktop Tauri shell and must work offline. **Self-host IBM Plex Sans + IBM Plex Mono** (`@fontsource/ibm-plex-sans` + `@fontsource/ibm-plex-mono`, weights 400/500/600, latin subset) instead of the Google CDN link. Keep the fallback stacks exactly as the design declares them.

```
--font-sans: "IBM Plex Sans", system-ui, sans-serif;
--font-mono: "IBM Plex Mono", monospace;
```

Global body rule from the design: `-webkit-font-smoothing: antialiased`.

### 1.2 Color palette — semantic roles

Every hex below appears in the design. Occurrence counts are given where they help identify the primary tokens.

#### Surfaces (warm paper family)

| Hex                   | Role                                                                                      | Where                                                        |
| --------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `#EEEBE4`             | `surface-canvas` — app root / window background; also the right aside background          | `body`, artboard root, `<aside>`, file-panel header          |
| `#E5E1D8`             | `surface-rail` — nav rail background; also active settings-section row                    | nav, settings section active                                 |
| `#F5F2EC`             | `surface-main` — main content pane background; also the _ink-on-dark_ text color          | chat/work/library/settings `<section>`, text on dark buttons |
| `#FFFDF9`             | `surface-raised` — cards, popovers, inputs, dialogs, toggle knob                          | 41× — the primary card fill                                  |
| `#FAF7F1`             | `surface-sunken` — card headers and footers, hover fill for output rows                   | card header/footer strips                                    |
| `#F9F6F0`             | `surface-inactive` — non-active run cards, older version rows                             | run card (not running/paused), history v-not-latest          |
| `#EFEAE0`             | `surface-muted` — secondary button fill, progress track, inline-code chip, resolution row | 52×                                                          |
| `#F1ECE2`             | `surface-muted-2` — wide timeline track, selected model row, palette row hover            |                                                              |
| `#EAE5DA`             | `surface-muted-hover`                                                                     | density button hover, "Full view" hover                      |
| `#E5DFD3`             | `surface-muted-active` — hover for `#EFEAE0` buttons                                      | 12× (most common hover)                                      |
| `#DBD6CB` / `#D2CCC0` | ⌘K command button fill / its hover                                                        | nav footer only                                              |
| `#E7E3D9`             | inline-code background inside a chat paragraph (15px body)                                |                                                              |
| `#26241F`             | `surface-terminal` — terminal artifact background                                         |                                                              |
| `#37342D`             | terminal internal divider                                                                 |                                                              |

#### Text

| Hex                | Role                                                                                    | Notes                                 |
| ------------------ | --------------------------------------------------------------------------------------- | ------------------------------------- |
| `#1E1D1B`          | `text-primary` (INK) — headings, body, primary button bg                                | 53×                                   |
| `#3A3833`          | `text-body-alt` — prose inside artifact previews; rail run labels                       |                                       |
| `#4A4842`          | `text-secondary` — button labels, log text, inactive nav                                | 24×                                   |
| `#5A564D`          | `text-code-preview` — mono preview body inside the chat artifact card                   |                                       |
| `#6E6A61`          | `text-tertiary` — blurbs, notes, DONE status, terminal badge bg                         | 24×                                   |
| `#8A8578`          | `text-muted` (MUTE) — all mono metadata labels, section eyebrows                        | 75× — the most-used color in the file |
| `#A39D91`          | `text-faint` — timestamps, hint rows, "… 34 more lines", axis labels                    | 32×                                   |
| `#B9B3A6`          | `text-gutter` — diff line numbers; also the running-lane bar color and resizer hairline |                                       |
| `#C9C2B5`          | `text-disabled-dot` — completed-run dot, muted chart bar                                |                                       |
| `#D8D3C8`          | terminal body text                                                                      |                                       |
| `#A8A297`          | terminal header text                                                                    |
| `#8A857A`          | terminal prompt line (`$ …`)                                                            |
| `#F5F2EC`          | text on dark (INK) buttons and toast                                                    |
| `#FFFFFF` (`#fff`) | text inside colored badges/pills and checklist ✓                                        |

#### Borders

| Hex               | Role                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| `#DCD6CB`         | `border-default` — every card, button outline, input (59×)                                     |
| `#D5CFC3`         | `border-strong` — nav rail right edge, aside left edge, active run card, pending checklist box |
| `#E2DDD3`         | `border-subtle` — 46px header bottoms, pane dividers, tab strip underline                      |
| `#EFEAE0`         | `border-hairline` — inside-card dividers (header/footer separators)                            |
| `#F1ECE2`         | `border-hairline-2` — table/list row separators                                                |
| `#F5F1E8`         | `border-hairline-3` — settings log rows, artifact picker rows                                  |
| `#EAE5DA`         | divider inside the chat artifact card (header/footer)                                          |
| `#CFC9BE`         | `border-popover` — dropdowns, palette dialog, selected list rows; also the scrollbar thumb     |
| `#B9B3A6`         | `border-hover` — input/picker hover border                                                     |
| `rgba(0,0,0,.06)` | traffic-light hairline                                                                         |

#### Accents

| Hex                   | Token                           | Role                                                                                   |
| --------------------- | ------------------------------- | -------------------------------------------------------------------------------------- |
| `#3A5FCC`             | `accent-blue` (BLUE)            | Links, "Alpaca" speaker label, PAUSED status, MD badge, chart bars, `steer` log tag    |
| `#28459B`             | `accent-blue-hover`             | `a:hover`                                                                              |
| `#2E8B62`             | `status-green` (GREEN)          | Connected, RUNNING, done lanes, checklist ✓, "yes" cells, toggle-on, spawn tag         |
| `#1E5C3C`             | `green-ink`                     | Text on green-tinted surfaces (added diff lines, done banner)                          |
| `#B5892C`             | `accent-gold` (GOLD)            | QUEUED status, pin star ★, callout left rule                                           |
| `#7A5C15`             | gold-ink                        | Pinned button label                                                                    |
| `#E0CC9A` / `#F7EFDA` | gold-border / gold-fill         | Pinned button                                                                          |
| `#C0432B`             | `status-red` (RED)              | Blocked/waiting, "no" cells, Work nav badge, deleted-diff count, WEB badge             |
| `#8C2F1E`             | `red-ink`                       | Text on red-tinted surfaces (Cancel button, deleted diff lines, "unwired"/"warn" tags) |
| `#8C4A2F`             | `amber-ink`                     | Confirmation-required copy, `steer →` pill text, "asks" tag, `tool` log tag            |
| `#5B4B9A` / `#E9E5F5` | violet-ink / violet-fill        | `artifact` log tag                                                                     |
| `#7A6BB8`             | CSV badge background            |
| `#4A4842`             | IMG badge background            |
| `#6E6A61`             | OUT (terminal) badge background |

#### Tinted status surfaces

| Fill      | Border    | Ink       | Meaning                                      |
| --------- | --------- | --------- | -------------------------------------------- |
| `#E3F0E8` | `#CBE0D3` | `#1E5C3C` | success / live / active / spawn              |
| `#F0F6F1` | —         | `#1E5C3C` | added diff line background                   |
| `#F7E7DE` | `#E9D3C6` | `#8C2F1E` | error / cancelled / unwired / provider-off   |
| `#FBF0EC` | —         | `#8C2F1E` | removed diff line background                 |
| `#F3E3D8` | —         | `#8C4A2F` | warning / needs-approval / steer pill        |
| `#FBF1E9` | `#E3C9B8` | `#8C4A2F` | confirmation-required banner                 |
| `#E9DBCF` | —         | —         | inner border of the confirmation command box |
| `#E4EAFA` | —         | `#3A5FCC` | steer log tag fill                           |
| `#EFEAE0` | —         | `#4A4842` | neutral tag fill                             |

#### Window chrome (macOS traffic lights, decorative)

`#E0564A` (close) · `#E8A93D` (minimize) · `#57A85C` (zoom) — 12px circles with a `1px solid rgba(0,0,0,.06)` ring.

#### Misc

`#7FC79A` — toast status dot. `#7EA98F` / `#C99A8C` — diff gutter numbers on added / removed lines.

### 1.3 Type scale

Two families only. Weights used: **400** (default), **500**, **600**. No 700 anywhere.

**Sans roles**

| Role                | Size   | Weight  | Letter-spacing | Line-height | Color                 | Where                                                              |
| ------------------- | ------ | ------- | -------------- | ----------- | --------------------- | ------------------------------------------------------------------ |
| `display`           | 21px   | 600     | −.02em         | default     | `#1E1D1B`             | Library doc-preview `h1`                                           |
| `page-title`        | 20px   | 600     | −.02em         | 1.3         | `#1E1D1B`             | Work detail `h2`                                                   |
| `section-title`     | 19px   | 600     | −.02em         | default     | `#1E1D1B`             | Settings `h2`; HTML-preview title; stat values                     |
| `panel-title`       | 17px   | 600     | −.015em        | default     | `#1E1D1B`             | Library artifact name                                              |
| `msg-body`          | 15px   | 400     | —              | 1.6         | `#1E1D1B`             | Chat message paragraphs (`text-wrap: pretty`)                      |
| `artifact-title-lg` | 15px   | 600     | −.015em        | 1.4         | `#1E1D1B`             | File-panel doc title                                               |
| `header-title`      | 14.5px | 600     | −.01em         | default     | `#1E1D1B`             | 46px pane headers ("Assistant", "Work", "Library", "Settings")     |
| `brand`             | 14px   | 600     | −.01em         | default     | `#1E1D1B`             | Nav wordmark                                                       |
| `input`             | 14px   | 400     | —              | 1.5         | `#1E1D1B`             | Composer textarea, palette input                                   |
| `prose`             | 13.5px | 400     | —              | 1.7         | `#3A3833`             | Library doc-preview body                                           |
| `card-title`        | 13.5px | 600     | −.005em        | 1.4         | `#1E1D1B`             | Run-card titles, settings card titles, checklist items (full size) |
| `nav-item`          | 13px   | 500     | —              | —           | INK/`#4A4842`         | Nav rail buttons                                                   |
| `btn-primary`       | 13px   | 600     | —              | —           | `#F5F2EC`             | Approve / Send                                                     |
| `list-title`        | 13px   | 500     | —              | 1.4         | `#1E1D1B`             | Work list rows, settings row names                                 |
| `body-sm`           | 13px   | 400     | —              | 1.6         | `#6E6A61`             | Settings blurbs, empty states                                      |
| `body-xs`           | 12.5px | 400     | —              | 1.5–1.65    | `#3A3833` / `#4A4842` | Panel prose, artifact names, resolution notes                      |
| `label-md`          | 12.5px | 500     | —              | —           | `#1E1D1B`             | Artifact picker name, library row name, artifact tabs              |
| `btn-md`            | 12px   | 500     | —              | —           | `#1E1D1B`             | Work-detail action buttons                                         |
| `meta-sm`           | 12px   | 400     | —              | 1.5         | `#6E6A61`             | Settings row descriptions, event-log text                          |
| `btn-sm`            | 11.5px | 500     | —              | —           | varies                | Most secondary buttons, panel tabs, file rows                      |
| `caption`           | 11.5px | 400     | —              | 1.35–1.45   | `#3A3833` / `#6E6A61` | Rail run labels, run notes                                         |
| `btn-xs`            | 11px   | 400/500 | —              | —           | `#4A4842` / `#6E6A61` | Card-footer ghost buttons, "Full view"                             |

**Mono roles** (all `IBM Plex Mono`)

| Role             | Size    | Weight | Letter-spacing | Transform  | Color                 | Where                                                                    |
| ---------------- | ------- | ------ | -------------- | ---------- | --------------------- | ------------------------------------------------------------------------ |
| `eyebrow-xs`     | 9px     | 400    | .12em          | uppercase  | `#A39D91` / `#8A8578` | "Running now", "Parallel work", "Files · n"                              |
| `tag`            | 9px     | 400    | .06–.08em      | uppercase  | per-tag               | Log tags, settings status tags                                           |
| `pill-xs`        | 9px     | 400    | .04–.06em      | none/upper | `#8C4A2F`             | `steer →` pill, `follow-up →` pill                                       |
| `eyebrow-sm`     | 9.5px   | 400    | .1–.14em       | uppercase  | varies                | Speaker labels (`You ·` `Alpaca`), "Run finished ·", card section labels |
| `meta`           | 9.5px   | 400    | —              | —          | `#8A8578` / `#A39D91` | Timestamps, agent names, axis labels, lane labels                        |
| `meta-10`        | 10px    | 400    | —              | —          | `#8A8578` / `#A39D91` | Header dates, spend, counts, hint rows                                   |
| `meta-10.5`      | 10.5px  | 400    | —              | —          | `#8A8578` / `#4A4842` | Work-detail meta row, wide lane labels, model button                     |
| `code-sm`        | 10.5px  | 400    | —              | —          | `#3A3833`             | Compact diff/terminal in the side panel (line-height 1.8–1.85)           |
| `code`           | 11.5px  | 400    | —              | —          | `#3A3833` / `#5A564D` | Full-size code/diff/terminal (line-height 1.85–1.9)                      |
| `code-inline-sm` | 11–12px | 400    | —              | —          | `#1E1D1B`             | Inline `<code>` inside artifact prose                                    |
| `code-inline`    | 13px    | 400    | —              | —          | `#1E1D1B`             | Inline `<code>` inside a 15px chat paragraph                             |
| `badge-xs`       | 6.5px   | 600    | —              | —          | `#fff`                | 14–16px file badges                                                      |
| `badge-sm`       | 7px     | 600    | —              | —          | `#fff`                | 17px file badges                                                         |
| `badge-md`       | 8px     | 600    | —              | —          | `#fff`                | 19px file badge (chat artifact card)                                     |
| `badge-lg`       | 9.5px   | 600    | —              | —          | `#fff`                | 32px library badge                                                       |
| `count-badge`    | 9.5px   | 600    | —              | —          | `#fff`                | Work nav unread count                                                    |

**Letter-spacing inventory:** `−.02em`, `−.015em`, `−.01em`, `−.005em` (tight, headings only) · `.04em`, `.05em`, `.06em`, `.08em`, `.1em`, `.12em`, `.14em` (wide, mono eyebrows/tags only).

**Line-height inventory:** `1.3` (page title) · `1.35` (rail label) · `1.4` (card titles) · `1.45` (toast, notes) · `1.5` (input, small prose) · `1.6` (chat body, blurbs) · `1.65` (panel prose) · `1.7` (library prose) · `1.75` (chat artifact preview) · `1.8` (terminal compact) · `1.85` (code) · `1.9` (full diff).

### 1.4 Spacing rhythm

The design is on a loose 1px scale but clusters strongly. Canonical values, most→least used:

`2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10 · 11 · 12 · 13 · 14 · 15 · 16 · 17 · 18 · 20 · 22 · 24 · 26 · 30 · 32 · 34`

Recurring composites:

| Context                 | Padding                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| Pane header (46px tall) | `0 26px` (chat) · `0 18px` (work/library/aside)                                                               |
| Chat transcript         | `30px 0 10px` outer, `0 26px` inner                                                                           |
| Composer region         | `14px 26px 20px`                                                                                              |
| Card header strip       | `10px 14px` – `12px 16px`                                                                                     |
| Card body               | `13px 14px` (compact) · `16px 18px` (settings) · `26px 30px` (library doc)                                    |
| Card footer strip       | `9px 14px` · `10px 15px`                                                                                      |
| Primary button          | `11px` (block) · `9px 16px` (send) · `5px 11px` (small)                                                       |
| Secondary button        | `5px 10px` · `6px 11px` · `4px 9px` · `3px 8px` (xs)                                                          |
| Pill / tag              | `2px 6px` · `2px 7px` · `1px 5px` · `3px 8px` (chip) · `4px 9px` (filter chip)                                |
| List row                | `8px 11px` · `9px 10px` · `11px 12px` · `13px 16px`                                                           |
| Scroll body             | `13px 14px 18px` (panel) · `20px 24px 28px` (library) · `24px 30px 30px` (work) · `26px 32px 34px` (settings) |

Common gaps: `2` (nav list, tabs), `4` (file rows), `5`, `6` (button groups), `7`, `8`, `9` (message header), `10`, `11`, `12`, `14`, `26` (settings stats).

### 1.5 Radii

| Value  | Use                                                                                     |
| ------ | --------------------------------------------------------------------------------------- |
| `1px`  | Brand mark inner square                                                                 |
| `2px`  | Compact chart bar top corners (`2px 2px 0 0`)                                           |
| `3px`  | Inline code chip; full chart bar top (`3px 3px 0 0`); progress bar                      |
| `4px`  | Tags, pills, version chip, timeline bars/tracks, checklist boxes, small badges          |
| `5px`  | Brand mark; xs ghost buttons; small pin button                                          |
| `6px`  | **Default button radius**; image placeholder; command box; file rows                    |
| `7px`  | Nav items; primary buttons; palette rows; picker button; big badge                      |
| `8px`  | List rows; resolution row; terminal banner; small version rows                          |
| `9px`  | Popovers; toast; artifact preview cards; large version rows; scrollbar thumb            |
| `10px` | **Default card radius** — transcript cards, run cards, composer shell, library previews |
| `12px` | Command palette dialog                                                                  |
| `50%`  | All status dots, traffic lights, toggle knob                                            |
| `99px` | Filter chips, model chips, toggle track                                                 |

### 1.6 Shadows

| Token                | Value                            | Use                              |
| -------------------- | -------------------------------- | -------------------------------- |
| `shadow-card`        | `0 1px 2px rgba(30,29,27,.04)`   | Chat artifact card               |
| `shadow-card-active` | `0 1px 2px rgba(30,29,27,.05)`   | Active (running/paused) run card |
| `shadow-alert`       | `0 1px 3px rgba(192,67,43,.1)`   | Blocked composer action bar      |
| `shadow-popover`     | `0 12px 32px rgba(30,29,27,.18)` | Model picker, artifact picker    |
| `shadow-toast`       | `0 8px 24px rgba(30,29,27,.25)`  | Toast                            |
| `shadow-dialog`      | `0 18px 50px rgba(30,29,27,.22)` | Command palette                  |

Scrim: `rgba(30,29,27,.28)` full-bleed behind the palette. Invisible click-catchers (`position:fixed; inset:0`) sit at `z-index:39` (model picker) and `z-index:30` (artifact picker).

**z-index ladder:** resizers `10` → artifact-picker scrim `30` / dropdown `31` → model-picker scrim `39` / dropdown `40` → palette overlay `50` → toast `60`.

### 1.7 Animation

Exactly one keyframe in the whole design:

```css
@theme {
  --animate-pulse-oa: oaP 2s ease-in-out infinite;
  --animate-pulse-oa-fast: oaP 1.6s ease-in-out infinite;

  @keyframes oaP {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.4;
    }
  }
}
```

| Applied to                                                                     | Timing                          |
| ------------------------------------------------------------------------------ | ------------------------------- |
| "N running" header button dot (green, 6px)                                     | `oaP 2s ease-in-out infinite`   |
| Rail running-run dot (6px) and run-card dot (7px), `status === "running"` only | `oaP 2s ease-in-out infinite`   |
| Blocked-composer warning dot (red, 6px)                                        | `oaP 1.6s ease-in-out infinite` |

No transitions are declared anywhere. Hover changes are instantaneous in the export; adding a `transition: background-color 120ms ease, border-color 120ms ease` is an acceptable, invisible-at-rest refinement, but **no motion beyond `oaP` is part of the design**.

### 1.8 Scrollbars

Applied via the `.sc` class to every scroll container:

```css
@utility sc {
  &::-webkit-scrollbar {
    width: 9px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: #cfc9be;
    border-radius: 9px;
  }
}
```

No hover state, no horizontal rule. `overflow-x: auto` regions (code/terminal) inherit the same styling.

### 1.9 Ready-to-paste Tailwind v4 `@theme` block

```css
@import "tailwindcss";

@theme {
  /* ---- Fonts (self-hosted; see §1.1) ---- */
  --font-sans: "IBM Plex Sans", system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", monospace;

  /* ---- Surfaces ---- */
  --color-canvas: #eeebe4;
  --color-rail: #e5e1d8;
  --color-main: #f5f2ec;
  --color-raised: #fffdf9;
  --color-sunken: #faf7f1;
  --color-inactive: #f9f6f0;
  --color-muted: #efeae0;
  --color-muted-2: #f1ece2;
  --color-muted-hover: #eae5da;
  --color-muted-active: #e5dfd3;
  --color-cmd: #dbd6cb;
  --color-cmd-hover: #d2ccc0;
  --color-code-chip: #e7e3d9;
  --color-terminal: #26241f;
  --color-terminal-line: #37342d;

  /* ---- Text ---- */
  --color-ink: #1e1d1b;
  --color-ink-hover: #37352f;
  --color-body: #3a3833;
  --color-secondary: #4a4842;
  --color-preview: #5a564d;
  --color-tertiary: #6e6a61;
  --color-muted-fg: #8a8578;
  --color-faint: #a39d91;
  --color-gutter: #b9b3a6;
  --color-disabled: #c9c2b5;
  --color-on-dark: #f5f2ec;
  --color-term-fg: #d8d3c8;
  --color-term-head: #a8a297;
  --color-term-prompt: #8a857a;

  /* ---- Borders ---- */
  --color-line: #dcd6cb;
  --color-line-strong: #d5cfc3;
  --color-line-subtle: #e2ddd3;
  --color-line-hair: #efeae0;
  --color-line-hair-2: #f1ece2;
  --color-line-hair-3: #f5f1e8;
  --color-line-card: #eae5da;
  --color-line-popover: #cfc9be;
  --color-line-hover: #b9b3a6;

  /* ---- Accents / status ---- */
  --color-blue: #3a5fcc;
  --color-blue-hover: #28459b;
  --color-blue-tint: #e4eafa;
  --color-green: #2e8b62;
  --color-green-ink: #1e5c3c;
  --color-green-tint: #e3f0e8;
  --color-green-line: #cbe0d3;
  --color-green-diff: #f0f6f1;
  --color-green-dot: #7fc79a;
  --color-gold: #b5892c;
  --color-gold-ink: #7a5c15;
  --color-gold-tint: #f7efda;
  --color-gold-line: #e0cc9a;
  --color-red: #c0432b;
  --color-red-ink: #8c2f1e;
  --color-red-tint: #f7e7de;
  --color-red-line: #e9d3c6;
  --color-red-diff: #fbf0ec;
  --color-amber-ink: #8c4a2f;
  --color-amber-tint: #f3e3d8;
  --color-amber-surface: #fbf1e9;
  --color-amber-line: #e3c9b8;
  --color-amber-line-2: #e9dbcf;
  --color-violet: #5b4b9a;
  --color-violet-tint: #e9e5f5;

  /* badge fills */
  --color-badge-md: #3a5fcc;
  --color-badge-rs: #2e8b62;
  --color-badge-pln: #b5892c;
  --color-badge-out: #6e6a61;
  --color-badge-csv: #7a6bb8;
  --color-badge-web: #c0432b;
  --color-badge-img: #4a4842;

  /* window chrome */
  --color-tl-close: #e0564a;
  --color-tl-min: #e8a93d;
  --color-tl-max: #57a85c;

  /* ---- Type scale (fractional px is intentional) ---- */
  --text-2xs: 9px;
  --text-2xs--line-height: 1;
  --text-2xs-plus: 9.5px;
  --text-2xs-plus--line-height: 1;
  --text-xs: 10px;
  --text-xs--line-height: 1.4;
  --text-xs-plus: 10.5px;
  --text-xs-plus--line-height: 1.4;
  --text-sm: 11px;
  --text-sm--line-height: 1.4;
  --text-sm-plus: 11.5px;
  --text-sm-plus--line-height: 1.4;
  --text-base: 12px;
  --text-base--line-height: 1.5;
  --text-base-plus: 12.5px;
  --text-base-plus--line-height: 1.6;
  --text-md: 13px;
  --text-md--line-height: 1.6;
  --text-md-plus: 13.5px;
  --text-md-plus--line-height: 1.6;
  --text-lg: 14px;
  --text-lg--line-height: 1.5;
  --text-lg-plus: 14.5px;
  --text-lg-plus--line-height: 1.3;
  --text-xl: 15px;
  --text-xl--line-height: 1.6;
  --text-2xl: 17px;
  --text-2xl--line-height: 1.3;
  --text-3xl: 19px;
  --text-3xl--line-height: 1.3;
  --text-4xl: 20px;
  --text-4xl--line-height: 1.3;
  --text-5xl: 21px;
  --text-5xl--line-height: 1.3;

  --tracking-tightest: -0.02em;
  --tracking-tighter: -0.015em;
  --tracking-tight: -0.01em;
  --tracking-snug: -0.005em;
  --tracking-label: 0.06em;
  --tracking-tag: 0.08em;
  --tracking-eyebrow: 0.1em;
  --tracking-eyebrow-w: 0.12em;
  --tracking-speaker: 0.14em;

  /* ---- Radii ---- */
  --radius-xs: 3px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 7px;
  --radius-xl: 8px;
  --radius-2xl: 9px;
  --radius-3xl: 10px;
  --radius-4xl: 12px;
  --radius-pill: 99px;

  /* ---- Shadows ---- */
  --shadow-card: 0 1px 2px rgba(30, 29, 27, 0.04);
  --shadow-card-active: 0 1px 2px rgba(30, 29, 27, 0.05);
  --shadow-alert: 0 1px 3px rgba(192, 67, 43, 0.1);
  --shadow-popover: 0 12px 32px rgba(30, 29, 27, 0.18);
  --shadow-toast: 0 8px 24px rgba(30, 29, 27, 0.25);
  --shadow-dialog: 0 18px 50px rgba(30, 29, 27, 0.22);

  /* ---- Fixed layout dimensions ---- */
  --spacing-rail: 196px;
  --spacing-settings-nav: 220px;
  --spacing-header: 46px;
  --spacing-transcript: 720px;
  --spacing-transcript-d: 780px;
  --spacing-aside: 396px;
  --spacing-worklist: 340px;
  --spacing-liblist: 326px;
  --spacing-detail-max: 760px;
  --spacing-settings-max: 660px;
  --spacing-palette: 560px;

  /* ---- Animations ---- */
  --animate-pulse-oa: oaP 2s ease-in-out infinite;
  --animate-pulse-oa-fast: oaP 1.6s ease-in-out infinite;

  @keyframes oaP {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.4;
    }
  }
}

@layer base {
  body {
    margin: 0;
    background: var(--color-canvas);
    color: var(--color-ink);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
  }
  a {
    color: var(--color-blue);
    text-decoration: none;
  }
  a:hover {
    color: var(--color-blue-hover);
  }
}

@utility sc {
  &::-webkit-scrollbar {
    width: 9px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    background: var(--color-line-popover);
    border-radius: 9px;
  }
}
```

> **Note on Tailwind v4 + fractional px.** Sizes like `11.5px` and `9.5px` are load-bearing (the design is dense and these read differently from their rounded neighbours). Keep them exact — either via the `--text-*` tokens above or arbitrary values `text-[11.5px]`. Do not round to Tailwind's default scale.

---

## 2. Layout skeleton

Root artboard: `1440 × 900`, `position: relative`, `display: flex`, `background: #EEEBE4`, `overflow: hidden`. In the real app this is the full window; every pane below flexes.

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ NavRail 196px                │  <one of four view sections, flex:1>            │
│ (fixed, non-scrolling)       │                                                 │
└───────────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Nav rail (always mounted)

```
nav  width 196  flex-shrink:0  bg #E5E1D8  border-right 1px #D5CFC3
     display:flex  flex-direction:column  padding 16px 12px
 ├ TrafficLights      gap 8   padding 2px 6px 0   margin-bottom 18
 ├ Brand              gap 9   padding 0 6px       margin-bottom 22
 ├ NavList            flex-col gap 2              (Chat / Work / Library; shipped: + Memory — §2.4a)
 ├ RunningNow         margin-top 22  padding 0 6px
 │    ├ eyebrow "Running now"  margin-bottom 8
 │    └ list flex-col gap 8
 └ Footer             margin-top:auto  flex-col gap 10
      ├ CommandButton (⌘K)
      ├ ConnectionRow
      └ NavItem Settings
```

The rail never scrolls; `Running now` is expected to hold ≤ ~5 items (3 in the mock).

### 2.2 Chat view (`view === "chat"`)

```
section  flex:1  min-width:0  flex-col  bg #F5F2EC
 ├ Header       height 46  flex-shrink:0  border-bottom 1px #E2DDD3  padding 0 26px  justify-between
 ├ Transcript   flex:1  overflow-y:auto (.sc)  padding 30px 0 10px  min-height:0
 │    └ inner   max-width 720px (dense: 780px)  margin 0 auto  padding 0 26px
 └ Composer     flex-shrink:0  border-top 1px #E2DDD3  bg #F5F2EC  padding 14px 26px 20px
      └ inner   max-width 720px  margin 0 auto
```

Rendered beside it, only when `workOpen || panelArt`:

```
 ├ Resizer  width 7  align-self:stretch  cursor col-resize  margin 0 -3px  z-index 10
 └ aside    width = workW (default 396, min 300, max 600)  flex-shrink:0
            bg #EEEBE4  border-left 1px #D5CFC3  flex-col
            ── two mutually exclusive modes ──
            (a) Work pane   (panelArt === null)
                ├ header 46  padding 0 18  border-bottom 1px #E2DDD3
                └ body   flex:1 overflow-y:auto (.sc) padding 14
            (b) File panel  (panelArt !== null)
                ├ header block (relative; hosts the picker dropdown)
                │   ├ row1 padding 9px 12px 7px  gap 7
                │   └ row2 tab strip padding 0 12
                └ body   flex:1 overflow-y:auto (.sc) padding 13px 14px 18px
```

**Scrollable regions in chat:** transcript, aside body, artifact-picker dropdown (max-height 340). The composer, headers and rail never scroll.

_Shipped addition — not in the design:_ a **conversation column** sits to the **left** of the transcript (`components/chat/SessionSidebar.tsx` — the lane's conversations with `New chat`, rename, archive, delete and `Show more`). `width = chatSessionsW` (default 236, min 200, max 360), `flex-shrink:0`, followed by its own 7px resizer (direction `+1`). Collapsed, it leaves a mono `Conversations` button in the chat header as the way back.

_Shipped addition — not in the design (design 11 §5, owner decisions CQ-5, CQ-7):_

- **Working state card** (`views/chat/WorkingStateCard.tsx`) — the first child of the aside in mode (a), above the Work pane: a collapsible block (`flex-shrink:0`, `max-height:45%`, `border-bottom 1px #D5CFC3`), open by default. Its header is the whole row as one button (`padding 10px 18px`, `aria-expanded`): the 9.5px eyebrow `Working state`, mono 9.5px `#A39D91` `updated <relative>`, and `▾`/`▸` pushed right. The body (`padding 0 18px 12px`, its own `.sc` scroll) is the conversation's `working_state`: the topic in 13px/500 ink, then `Goal:`, the `Done` / `Asked` / `Decided` / `Open` lists (12px, disc bullets; `Asked` is the questions the person asked and had answered, design 11 rev 1.7), `Next:`, and the refs as mono 9.5px chips — `task …` underlined and opening the run in Work (`focusRun`, or the Work view for a short id), `artifact …` opening the Library, anything else plain. Every string through `EscapedText` (§3.14's escape span). Empty state, 12px `#8A8578`: _"Nothing summarised yet — the whole conversation is still in view"_. It reads the selected conversation's row of the `GET /v1/sessions` list the column already holds; mode (b) does not draw it.
- **`Start fresh`** — under the conversation column's header, a 1px-bordered row (`padding 6px 14px`) holding one verb in `New chat`'s style, right-aligned: `POST /v1/sessions` with `inherit: false`, disabled while a conversation is opening. The header has no room for a second verb at the column's widths.
- **Continuing from** (`views/chat/ContinuingFromLine.tsx`) — the transcript column's first line while the latest turn's `done.continued_from` is set: mono 9.5px `#A39D91`, `margin-bottom 20px`, _"Continuing from: <topic> (ended <day month>)"_ — the topic through `EscapedText`, _"the previous conversation"_ when it is empty, the date left out when the column's rows do not hold that conversation.

### 2.3 Work view (`view === "work"`)

```
section  flex:1  display:flex  bg #F5F2EC
 ├ List      width = workListW (340, min 260, max 480)  flex-shrink:0
 │           border-right 1px #E2DDD3  flex-col
 │   ├ header 46  padding 0 18  border-bottom 1px #E2DDD3
 │   └ body   flex:1 overflow-y:auto (.sc) padding 10
 ├ Resizer   width 7  (drag direction +1)
 └ Detail    flex:1  min-width:0  overflow-y:auto (.sc)
     └ inner padding 24px 30px 30px  max-width 760px
```

The detail column has no sticky header — the whole column scrolls as one.

### 2.4 Library view (`view === "library"`)

```
section  flex:1  display:flex  bg #F5F2EC
 ├ List      width = libListW (326, min 260, max 480)  flex-shrink:0  border-right 1px #E2DDD3
 │   ├ header 46  padding 0 18
 │   ├ KindFilterBar  padding 12px 14px 8px  gap 5  flex-wrap  border-bottom 1px #EFEAE0
 │   └ body   flex:1 overflow-y:auto (.sc) padding 8
 ├ Resizer   width 7  (drag direction +1)
 └ Detail    flex:1  min-width:0  flex-col
     ├ Head   flex-shrink:0  padding 16px 24px 0   (title row + tab strip)
     └ Body   flex:1 overflow-y:auto (.sc)  padding 20px 24px 28px  min-height:0
```

Unlike Work, the Library detail head is **pinned** and only the body scrolls.

### 2.4a Memory view (`view === "memory"`) — _shipped; not in the design_

The fifth top-level view (memory redesign, owner decisions G30 and MD-9), in the Library's shape so it needs no new layout primitive:

```
section  flex:1  display:flex  bg #F5F2EC
 ├ List      width 326 (= libListW's default; fixed — no resizer)  flex-shrink:0  border-right 1px #E2DDD3
 │   ├ header 46  padding 0 18   ("Memory" + count meta + Add note)
 │   ├ FilterBlock  padding 12px 14px 10px  gap 8  border-bottom 1px #EFEAE0
 │   │    scope chips (Global / This project) · search input · status chips
 │   └ body   flex:1 overflow-y:auto (.sc) padding 8
 └ Detail    flex:1  min-width:0  flex-col
     ├ Head   flex-shrink:0  padding 16px 24px 0   (title row + verbs + tab strip)
     └ Body   flex:1 overflow-y:auto (.sc)  padding 20px 24px 28px  min-height:0
```

As in the Library, the detail head is pinned and only the body scrolls. §5.7 has the content.

### 2.5 Settings view (`view === "settings"`)

```
section  flex:1  display:flex  bg #F5F2EC
 ├ SectionNav  width 220  flex-shrink:0  border-right 1px #E2DDD3  padding 16px 12px
 │   ├ "Settings" 14.5/600  padding 0 8  margin-bottom 14
 │   └ list flex-col gap 2
 └ Body        flex:1  overflow-y:auto (.sc)  padding 26px 32px 34px  min-height:0
     └ inner   max-width 660px
```

### 2.6 Overlays (siblings of the artboard root, `position: absolute`)

| Overlay         | Position                                                                              | z   |
| --------------- | ------------------------------------------------------------------------------------- | --- |
| Toast           | `right 20 · bottom 20`                                                                | 60  |
| Command palette | `inset 0`, scrim `rgba(30,29,27,.28)`, content `justify-center` + `padding-top 120px` | 50  |

### 2.7 Resizers (3 identical in the design; 4 shipped)

```
width 7px · flex-shrink 0 · align-self stretch · cursor col-resize
margin 0 -3px · position relative · z-index 10
title "Drag to resize · double-click to reset"
hover background: linear-gradient(90deg, transparent 2px, #B9B3A6 2px, #B9B3A6 4px, transparent 4px)
```

i.e. the hover reveals a 2px `#B9B3A6` hairline centred in the 7px hit area. The negative margin makes the grab zone overlap both neighbours by 3px without shifting layout.

| Resizer                                             | State key       | Default | Min | Max | Direction                            |
| --------------------------------------------------- | --------------- | ------- | --- | --- | ------------------------------------ |
| Chat ↔ aside                                        | `workW`         | 396     | 300 | 600 | `-1` (dragging left grows the aside) |
| Work list ↔ detail                                  | `workListW`     | 340     | 260 | 480 | `+1`                                 |
| Library list ↔ detail                               | `libListW`      | 326     | 260 | 480 | `+1`                                 |
| Conversations ↔ chat _(shipped; not in the design)_ | `chatSessionsW` | 236     | 200 | 360 | `+1`                                 |

---

## 3. Component inventory

Every component below is transcribed from the export's inline styles. "—" means the property is not set (browser default).

### 3.1 `TrafficLights`

Decorative macOS window buttons in the rail's top-left.
`display:flex; gap:8px; padding:2px 6px 0; margin-bottom:18px`
Three `span`s: `width/height 12px; border-radius:50%; border:1px solid rgba(0,0,0,.06)`; fills `#E0564A`, `#E8A93D`, `#57A85C`.
No states. In the real Tauri app these should either be replaced by the native traffic lights (`decorations: true` / overlay title bar) or kept as decorative and made functional via `getCurrentWindow().close()/minimize()/toggleMaximize()`.

### 3.2 `Brand`

`display:flex; align-items:center; gap:9px; padding:0 6px; margin-bottom:22px`

- Mark: `22×22; border-radius:5px; background:#1E1D1B; center` containing a `7×7; border-radius:1px; background:#EEEBE4` square.
- Wordmark: "OpenAlpaca" — `14px / 600 / -.01em`.

### 3.3 `NavItem`

The single most reused control. Style function from the logic block:

```
display:flex; align-items:center; gap:9px;
padding:8px 10px; border-radius:7px; border:none;
font-family:inherit; font-size:13px; font-weight:500;
cursor:pointer; text-align:left;
background: active ? #1E1D1B : transparent;
color:      active ? #F5F2EC : #4A4842;
```

| Variant  | Icon                                                              | Trailing                                                                                                                                   |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Chat     | 15×15 speech bubble, `stroke-width 1.8`, `currentColor`           | —                                                                                                                                          |
| Work     | 15×15 three stacked bars (rects r=1: 18×4 @4, 12×4 @11, 15×3 @18) | **Count badge**: `min-width:17px; height:17px; padding:0 4px; border-radius:9px; background:#C0432B; color:#fff; mono 9.5px/600; centered` |
| Library  | 15×15 folder path                                                 | mono `10px; opacity:.6` count                                                                                                              |
| Settings | 14×14 gear (circle r=3 + 8 spokes)                                | —                                                                                                                                          |

Label span is `flex:1`. **No hover state is declared for nav items** — active/inactive only. (If you add one, `background:#DBD6CB` on the inactive state matches the family; it is an addition, not from the design.)

### 3.4 `RunningNowSection`

- Container: `margin-top:22px; padding:0 6px`.
- Eyebrow: "Running now" — mono `9px`, `#8A8578`, `letter-spacing:.12em`, uppercase, `margin-bottom:8px`.
- List: `flex-col; gap:8px`.
- **`RailRunItem`** (button): `display:flex; align-items:center; gap:7px; background:transparent; border:none; padding:0; cursor:pointer; text-align:left; width:100%; font-family:inherit`. Hover: `opacity:.65`.
  - `StatusDot` 6px (see §3.20).
  - Label: `11.5px; color:#3A3833; line-height:1.35; ellipsis; flex:1` — uses the run's **short** title ("Connector audit", "Migration notes v34", "Memory compaction").
  - When the run is blocked: trailing `wait` — mono `8.5px; color:#C0432B`.
- Membership: runs whose status is **not** `done` and **not** `cancelled`.

### 3.5 `CommandButton` (⌘K affordance)

`display:flex; align-items:center; gap:8px; padding:7px 10px; border-radius:7px; background:#DBD6CB; border:1px solid #CFC9BE; font-family:'IBM Plex Mono'; font-size:10.5px; color:#4A4842; cursor:pointer`
Hover: `background:#D2CCC0`.
Content: `⌘K` (`font-weight:600`) then `Command` (`flex:1; text-align:left`).
This is the only visible entry point to the palette besides the keyboard shortcut.

### 3.6 `ConnectionRow`

`display:flex; align-items:center; gap:8px; padding:0 8px`

- Dot: `7×7; border-radius:50%; background:#2E8B62` (green = connected; use `#C0432B` for error, `#B5892C` for connecting — extrapolated from the status palette, not literally in the design).
- Label: mono `10px; color:#6E6A61` — "connected".
- _Shipped (Q04):_ two more labels, the shell's answers: `daemon is starting` with the gold dot (a daemon up but not answering yet, which the window waits for) and `version mismatch` with the red one (a daemon this app cannot use, left running).
- Instance id: mono `10px; color:#A39D91; margin-left:auto` — "7f3a" (first 4 chars of `instanceId`).

### 3.7 `PaneHeader` (46px)

`height:46px; flex-shrink:0; display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid #E2DDD3`

- Chat: `padding:0 26px`; title `14.5px/600/-.01em` + mono `10.5px #8A8578` date, `align-items:baseline; gap:10px`.
- Work / Library / aside: `padding:0 18px`; title `14.5px/600/-.01em` (aside work header uses `13.5px/600`) + mono `10px #8A8578` counts.

### 3.8 `DensityToggle` (chat header)

`font-size:11.5px; color:#4A4842; background:transparent; border:1px solid #DCD6CB; border-radius:6px; padding:4px 9px; cursor:pointer; font-family:inherit`
Hover `background:#EAE5DA`.
**Label shows the mode you would switch to:** `dense ? "Comfortable" : "Compact"`.

### 3.9 `RunningNowPill` (chat header, only when the aside is fully closed)

Rendered only when `!workOpen && !panelArt`.
`display:flex; align-items:center; gap:6px; font-size:11.5px; color:#1E1D1B; background:#EFEAE0; border:1px solid #DCD6CB; border-radius:6px; padding:4px 9px; cursor:pointer` · hover `#E5DFD3`.
Leading dot `6×6; border-radius:50%; background:#2E8B62; animation:oaP 2s ease-in-out infinite`, then `{activeCount} running`.

### 3.10 Chat message rows

#### `UserMessage`

```
wrapper: margin-bottom: 30px (dense: 20px)
label:   mono 9.5px · #8A8578 · letter-spacing .14em · uppercase · margin-bottom 8px   →  "You · 14:22"
body:    <p> margin 0 · 15px · line-height 1.6 · #1E1D1B · text-wrap: pretty
```

No avatar, no bubble, no background. The speaker label _is_ the avatar.

**Steer variant** — when the user message was routed to a running workflow, the label becomes a flex row (`align-items:center; gap:9px; margin-bottom:8px`) of:

1. the mono speaker label (as above, but a `span`),
2. a **steer pill**: mono `9px; color:#8C4A2F; background:#F3E3D8; border-radius:4px; padding:2px 6px; letter-spacing:.04em` → `steer → connector audit`.

#### `AssistantMessage`

```
wrapper: margin-bottom: 30px (dense: 20px)
header:  display:flex; align-items:center; gap:9px; margin-bottom:8px
  ├ speaker: mono 9.5px · #3A5FCC · letter-spacing .14em · uppercase  → "Alpaca"
  └ meta:    mono 9.5px · #A39D91                                      → "sonnet-4-6 · 3.8s · 1284/612 tok"
body:    <p> margin 0 0 14px · 15px · line-height 1.6 · #1E1D1B · text-wrap: pretty
```

The metadata line maps 1:1 onto the SSE `done` payload: `model · duration_ms → "3.8s" · tokens_in/tokens_out → "1284/612 tok"`.

**Inline code inside a 15px paragraph:** `font-family:'IBM Plex Mono'; font-size:13px; background:#E7E3D9; border-radius:3px; padding:1px 5px`.

Notes:

- **There are no avatar circles anywhere in the design.** Do not add them.
- User and assistant rows are the same width and alignment — no left/right split, no bubbles. Differentiation is purely the coloured mono speaker label.
- _Shipped:_ the body is not a single `<p>`. `components/chat/prose.ts` parses the markdown a model actually writes — paragraphs, bullet and ordered lists (an ordered list keeps its own start number), `**bold**` / `*italic*` (either may wrap a code span), inline code, `#`–`####` headings, thematic breaks, one level of `>` blockquote, fenced code with a language label and its own scroll, and pipe tables — into elements in this section's type. It is a fixed vocabulary with **no HTML and no dependency**, it parses incrementally so a half-received fence or table never flashes raw markup, and `_underscores_` are deliberately not emphasis. `marked` + DOMPurify stay the artifact renderers' business (§3.25).
- _Shipped:_ a user turn's attached files are drawn as cards under the message, read from the stored row's `content_json` file parts; the row's text is `content`, never the daemon's `display_text` with its `[Attachments: …]` suffix.

### 3.11 `StreamingIndicator` — **not present in the design; derive**

The export has no thinking/typing/streaming component. Build it from the design's own vocabulary:

- While `thinking` (before the first `delta`): an assistant header row rendered as usual, with the meta slot replaced by a `6×6` `#2E8B62` dot at `animation:oaP 2s ease-in-out infinite` followed by mono `9.5px #A39D91` "thinking…".
- While `delta`s stream: render the partial text in the normal `AssistantMessage` body; append a 2px-wide × 1em-tall `#1E1D1B` caret at `animation:oaP 1.6s ease-in-out infinite`.
- On `done`: swap the indicator for the real metadata line.
  Do **not** introduce spinners, skeletons, or bouncing dots — nothing of the kind exists in the design language.
- _Shipped (S2):_ when the turn carries SSE `reasoning {text}`, the `thinking…` label becomes a disclosure button — `thinking… (hide)` / `thinking… (show)`, open by default — over a panel in the same faint mono meta type on the raised surface: `max-height:88px` with its own scroll, 1px border, `border-radius` md, `padding:6px 9px`, `margin-bottom:8px`. It holds the last 4 000 characters, follows the newest text while it is pinned to the bottom, and is live only — reasoning is never stored and never part of `done.content`.

### 3.12 `RunReportCard` (a finished workflow reported into the transcript)

```
margin-bottom:26px; border-radius:10px; border:1px solid #DCD6CB;
background:#FFFDF9; overflow:hidden
```

- **Header strip**: `display:flex; align-items:center; gap:9px; padding:10px 14px; border-bottom:1px solid #EFEAE0; background:#FAF7F1`
  - dot `6×6; #2E8B62`
  - mono `9.5px; color:#2E8B62; letter-spacing:.1em; uppercase` → `Run finished · 13:41`
  - right (`margin-left:auto`) mono `10px; color:#A39D91` → `4d81c0a2 · 6m 12s · $0.22`
- **Body**: `padding:13px 14px`
  - title `13.5px/600; margin-bottom:6px`
  - paragraph `margin:0 0 11px; 13.5px; line-height:1.6; color:#4A4842`
  - chip row `display:flex; gap:6px; flex-wrap:wrap`:
    - primary artifact chip — `display:flex; align-items:center; gap:7px; font-size:11.5px; color:#1E1D1B; background:#EFEAE0; border:1px solid #DCD6CB; border-radius:6px; padding:5px 9px` · hover `#E5DFD3`; leading `FileBadge` at **14px** (`border-radius:3px`, mono `6.5px/600`).
    - secondary chip — same box but `background:transparent; color:#4A4842` · hover `#EFEAE0`.
- Status variants for the header strip (extrapolate consistently): failed → dot `#C0432B`, eyebrow `#C0432B`, `Run failed · hh:mm`; cancelled → dot `#8A8578`, eyebrow `#8A8578`.

_Shipped (rev 25):_ the `File written` card (`components/chat/WrittenArtifactCard.tsx`) — a file an agent wrote, in this card's house shape: a blue dot and eyebrow `File written · hh:mm`, `vN` at the right, then one row of badge, name and actions. The actions are `Open` (the file in its default app, `POST /v1/files/{id}/open`) and `Reveal in Finder` (`Show in folder` off macOS; the file in its folder, through the daemon's `POST /v1/files/{id}/reveal` by the file's id, drawn only inside the app's window) as **ghost xs**, then `Open in Library`.

_Shipped (rev 30, storage design Stage 2):_ a file an agent wrote into its project (a result file — `in_project` on the `artifact_written` frame, ST-12) gets the same card with the eyebrow `File written · in the project · hh:mm`, its name the file's path in the project, and no `vN` (a result file has no versions: OpenAlpaca keeps only the content it had before `file_write` or `file_edit` replaced or edited it, in the conversation's log under `sessions/<id>/snapshots/` — a shell command's changes keep no copy — and any longer history is the project's own — git's, where the project is a repository). `Open` is drawn only when the frame's `openable` is true (ST-18: a kind the Library keeps — text, Markdown or PDF, code or config, a table, a raster image, HTML, an archive or an office document); a script, a `.command`, an `.svg`, a `Makefile` or a dotfile gets `Reveal in Finder` alone. Each write of the same file draws its own card (told apart by the frame's time, since its version is always 1), and `Open in Library` lands on the Library's `Results in the project` side.

### 3.13 `ArtifactCard` (inline in the transcript)

```
border:1px solid #DCD6CB; border-radius:10px; background:#FFFDF9;
overflow:hidden; box-shadow:0 1px 2px rgba(30,29,27,.04)
```

| Zone           | Spec                                                                                                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Header         | `display:flex; align-items:center; gap:10px; padding:11px 14px; border-bottom:1px solid #EAE5DA`                                                                                                                                                       |
| · badge        | `FileBadge` 19px: `19×19; border-radius:4px; background:<kind color>; color:#fff; mono 8px/600; centered`                                                                                                                                              |
| · name         | `13px/500; flex:1`                                                                                                                                                                                                                                     |
| · version chip | mono `10px; color:#6E6A61; background:#EFEAE0; border-radius:4px; padding:2px 6px` → `v2`                                                                                                                                                              |
| · Open button  | **primary dark sm**: `11.5px/500; color:#F5F2EC; background:#1E1D1B; border:none; border-radius:6px; padding:5px 11px` · hover `#37352F`                                                                                                               |
| Preview body   | `padding:13px 14px; font-family:mono; font-size:11.5px; line-height:1.75; color:#5A564D` — first line (heading) `color:#1E1D1B; font-weight:500`; truncation line `color:#A39D91` → `… 34 more lines`                                                  |
| Footer         | `display:flex; align-items:center; gap:8px; padding:9px 14px; border-top:1px solid #EAE5DA; background:#FAF7F1`                                                                                                                                        |
| · context      | mono `10px; color:#8A8578` → `connector audit · review_agent`                                                                                                                                                                                          |
| · actions      | `margin-left:auto; display:flex; gap:6px` — **ghost xs buttons**: `font-size:11px; color:#4A4842; background:transparent; border:1px solid #DCD6CB; border-radius:5px; padding:3px 8px` · hover `#EFEAE0`. Labels: `Diff v1→v2`, `☆ Pin` / `★ Pinned`. |

### 3.14 `ToolConfirmationBanner` (in the transcript, when blocked)

```
border-radius:10px; border:1px solid #E3C9B8; background:#FBF1E9; padding:15px 16px
```

- Eyebrow: mono `9.5px; color:#8C4A2F; letter-spacing:.12em; uppercase; margin-bottom:9px` → `Confirmation required · shell_execute`
- Command box: mono `12px; color:#1E1D1B; background:#FFFDF9; border:1px solid #E9DBCF; border-radius:6px; padding:9px 11px` → the literal tool argument.
- Note: `font-size:12.5px; color:#6E6A61; margin-top:9px; line-height:1.5` → "review_agent is blocked on this. Answer in the composer to continue."

Maps to SSE `confirmation_requested {request_id, tool_name, tool_arguments}`.

_Shipped:_ the note's subject is whoever raised the prompt — the agent template's display name (from `GET /v1/agent-templates`, so it reads the same live and after a reload) for a workflow's prompt, and `Alpaca` for the main loop, whose `agent_id` is `orchestrator`. The banner is held against the **conversation**, not the turn's stream: a workflow's prompt arrives on the WS after its turn's `done`, and `GET /v1/chat/confirmations` seeds the cards on load, on reconnect and on every entry into the chat view — only from a read made since the view opened, and never a prompt the daemon has said is over (rev 24; API_MAP §4.1).

_Shipped (Learning v2, design 09 §4.4):_ the one exception to "the literal argument, never summarised" is a **daemon-authored preview, composed from the notes, never from the call's arguments** (since LQ11 the suggested text may be the chat model's own, and the preview says so). The frame's optional `preview` (SSE `confirmation_requested`, the WS twin and `GET /v1/chat/confirmations`) is drawn between the eyebrow and the command box: a mono eyebrow `From OpenAlpaca` (`9.5px; color:#6E6A61; uppercase`) over the text (`12.5px; color:#1E1D1B; line-height:1.5; white-space:pre-wrap`). The command box with the literal arguments stays below it. Until rev 30 only `memory_confirm` carried one — "Replace your saved note “X” with “B”? / Yours: … / New: … / Why: … (from what you said on <date>) / Your note is kept as history in the Memory view.", or for the chat model's own suggestion "… / New: … / Changes: tags none → tools / Suggested by the assistant on <date>. / …" (a `Changes:` line whenever the key, aliases, tags or validity change; no reason for the assistant's own; rev 18) — because its arguments are three opaque ids. The daemon leaves out of it every character §3.14's escape shows, and when it left any out a last line says so: "This preview leaves out N hidden character(s); the Memory view shows them as <U+…>." (rev 12). It quotes and counts the fields the Memory view's Suggestions card serves — the replaced note's text as its 600-byte excerpt, the suggestion's as its knowledge — so its number is that card's, and the line's bytes come out of the two texts (216 bytes each instead of 260), so the 1 KiB bound never cuts the date or the last line above it (rev 13). A card with no preview is drawn exactly as before.

_Shipped (rev 30, storage design Stage 2):_ four more tools carry a daemon-authored preview, drawn in the same place: `shell_execute` ("Runs in the project folder <root>. The command itself can reach files outside it.", or the conversation's scratch folder), `file_write` (where the file lands: written or replaced in the project folder, or saved as a by-product in the artifact store), `file_edit` (the file, the number of replacements and the first line, then `Replace:` and `With:` over the two texts, each escaped and cut after 1,000 bytes by the daemon) — both naming, when the path reaches its file through a link inside the project, the file that changes beside it (`docs/notes.md (a link to scripts/release.sh)`, the target escaped and counted like the path) — and a file `send` (the file, its size, the channel, the recipient and the name it is sent as; a message `send` carries no preview). Unlike `memory_confirm`'s, these are composed from the call's own path and strings: the daemon escapes each hidden character as `<U+XXXX>` and adds the count line, so the banner draws the text as served. A call the tool would refuse anyway raises no card at all. No rendering changed; the banner's doc comment (S6a.12) says so.

_Shipped (hidden characters on approval surfaces):_ the tool name, the command box and the note's agent name are escaped by `lib/hidden-chars` (the GUI's copy of core's `escape_hidden` / `escape_hidden_line`, derived from `src/lib/hidden-chars.json`, which the Rust side's tests read too): every hidden character — a set of Unicode's classes, not what a font draws: control, format, default-ignorable, unassigned and private-use characters and every blank but a plain space, U+FFFC among them (rev 14: macOS draws some unassigned code points as an empty cell with an advance; rev 16: the card's fonts draw a private-use code point as a box, but Apple's system fonts, which the chat apps use, draw some as nothing, and the set is one table for every surface; rev 17: a letter that a particular font happens to draw as an empty cell, U+16910 in JetBrains Mono among them, is outside the set, since no Unicode class names such letters), and in the name and the agent also a line break or a tab — is drawn as `<U+XXXX>` in a span (`EscapedText`: mono, `color:#8C2F1E; background:#F7E7DE; border-radius:3px; padding:0 2px`). When anything was escaped, one line sits directly under the command box (`12px; color:#8C2F1E; margin-top:7px; line-height:1.5`): "Note: this request contains N hidden character(s), shown as <U+…>." — the same words the CLI and the chat connectors print, counting name, arguments and agent. The command box is `dir="ltr"` with `unicode-bidi: isolate`. The eyebrow's capitals are OpenAlpaca's words only: the tool's name in it is `text-transform:none`, drawn as written, since capitals fold names that differ — a dotless `ı` and an `i`, a long `ſ` and an `s`, `Shell` and `shell` (rev 15). The preview is not escaped. The card is `overflow-wrap:anywhere`, which the eyebrow, the preview, the command box and the note inherit: a run with no break opportunity (a URL's query string, base64, a padded command) wraps at the card's edge rather than running past the command box, whose horizontal scrollbar macOS does not draw; an escape span is `white-space:nowrap` and never splits. A lone `command` / `cmd` / `script` / `query` / `path` / `url` argument (or a bare string) is shown bare only when it holds no C0 control character (U+0000–U+001F, what JSON writes out) and is neither empty nor starts or ends with whitespace (rev 14: bare, nothing marks where a value ends — `/srv/allowed ` is another file, and an empty value drew no box) or a combining mark (rev 15: one mark on a trailing space draws as a speck, and `trim` stops at it); otherwise the command box shows the pretty JSON, `\n` and `\t` written out, as the CLI and the chat connectors show it. A DEL or C1 control keeps the bare form and is drawn as an escape span. §3.16a's "{tool} is waiting on you", §3.33's `Approve pending {tool}` row and §3.19's "Waiting on you: {tool}" show the name the same way and, because they show only the name, add the whole request's count when it is not zero, as "its card shows N hidden character(s)" — after a " · " on §3.16a's line (in `color:#8C2F1E`) and §3.33's row, and as "…approve or deny it in the chat; its card shows N hidden character(s)." on §3.19's card. §3.15's note, §3.34's Always-allow toast and a run's Event log name the tool the same way with no count. Each of these one-line texts is `min-width:0; overflow-wrap:anywhere`.

_Shipped (several prompts pending):_ the composer's Approve, Deny and Always allow, ↵ on the focused Approve and §3.33's row answer the **oldest** pending prompt, while the transcript scrolls to the newest card. With more than one pending, the card they answer has the composer answer box's `border:1px solid #C0432B` in place of `#E3C9B8`, and its note ends "Approve and Deny in the composer answer this card first — 1 of N pending, oldest first."; every other card keeps its border and ends "k of N pending — the composer answers the card outlined in red first." §3.16a's line adds " · oldest of N pending — its card is outlined in red", §3.33's row " · oldest of N pending". With one pending, everything is as drawn above.

### 3.15 `ResolutionRow` (after approve/deny)

```
display:flex; align-items:center; gap:9px; padding:11px 13px;
border-radius:8px; background:#EFEAE0; border:1px solid #E2DDD3
```

- label mono `9.5px; color:#6E6A61; letter-spacing:.1em; uppercase` → `Approved` / `Denied`
- note `12.5px; color:#4A4842; flex:1`
- time mono `10px; color:#A39D91`

Copy from the design:

- approved → "shell_execute approved · cargo tree returned in 1.4s, review_agent resumed."
- denied → "shell_execute denied · review_agent skipped the dependency check and is finishing with 2 findings."

_Shipped:_ a third label, `Timed out` (T1) — the daemon's wait ran out and the tool did **not** run: "`<tool>` timed out — not run. Nobody answered in time, so the agent continued without it." The approved row starts as "`<tool>` approved · waiting for the tool to run…" and is upgraded in place by the WS `tool_executed` frame that matches it on tool name, time **and** owner (`agent_id` + `task_id`, F5). A prompt answered elsewhere or withdrawn clears the card and leaves no row. A fourth label, `Not waiting` (rev 24), is written when this window answers a card the daemon no longer holds — answered elsewhere, timed out or withdrawn before this window heard — and the answer is refused `404`: the card goes, no toast is shown, and the row reads "`<tool>` was answered already or is no longer waiting, so nothing was changed." The rows are kept in `views/chat/resolution-store.ts`, so they outlive a trip to another view; a conversation switch or a reload drops them. The same box shape carries the muted `Not sent to the model` note (§5.6).

### 3.16 `Composer`

Outer region: `flex-shrink:0; border-top:1px solid #E2DDD3; background:#F5F2EC; padding:14px 26px 20px`; inner `max-width:720px; margin:0 auto`. Two mutually exclusive states.

#### (a) Blocked state (a tool confirmation is pending)

1. **Warning row** — `display:flex; align-items:center; gap:8px; margin-bottom:10px`: dot `6×6; #C0432B; animation:oaP 1.6s ease-in-out infinite` + mono `10.5px; color:#8C4A2F; letter-spacing:.06em` → `shell_execute is waiting on you`.
2. **Action bar** — `display:flex; gap:8px; align-items:center; border:1px solid #C0432B; border-radius:10px; background:#FFFDF9; padding:8px; box-shadow:0 1px 3px rgba(192,67,43,.1)`

| Button           | Spec                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Approve**      | `flex:1; padding:11px; border-radius:7px; background:#1E1D1B; color:#F5F2EC; border:none; 13px/600` · hover `#37352F`. Trailing hint `↵` — mono `11px; opacity:.55`                   |
| **Deny**         | `flex:1; padding:11px; border-radius:7px; background:transparent; color:#1E1D1B; border:1px solid #DCD6CB; 13px/600` · hover `#EFEAE0`. Trailing hint `esc` — mono `11px; opacity:.5` |
| **Always allow** | `padding:11px 13px; border-radius:7px; background:transparent; color:#6E6A61; border:none; 12px` · hover `color:#1E1D1B`                                                              |

3. **Hint row** — `display:flex; justify-content:space-between; margin-top:9px`, both mono `10px; color:#A39D91`: left `composer paused until answered`, right `{spend} today`.

The textarea is **not rendered** while blocked — the action bar replaces it entirely.

_Shipped (design 09 §4.2):_ a card whose frame says `per_call: true` — `memory_confirm`, whose Approve is what makes a suggestion the user's own note — draws **no `Always allow`**: that approval is good for one call only, and the daemon ignores the scope anyway. Approve and Deny are unchanged; a Deny dismisses the suggestion for good.

_Shipped (N-GUI-3):_ while a prompt is pending, the blocked box is a `role="group"` container named "Pending approval" (`tabIndex=-1`). It takes the keyboard focus each time a new request becomes the oldest pending one; Enter on it does nothing, and Tab reaches Approve, where ↵ approves that request once. While the command palette is open or a text field holds the focus (an IME composition included), it waits: it takes the focus once the field is left for the page, and the end of a composition alone does not move it. When the command palette closes while a request waits, once the closing key is released, the field the palette was opened from gets its focus back if it is still on screen in the chat view, and the box keeps waiting; if the palette was opened from anything else, or that field is gone (the message field is, once the request arrives), and nothing else holds the focus, the current request's box takes it — never a button, never an earlier request's box, and nothing after a palette command that leaves the chat view; with no request waiting, closing the palette moves nothing. A focus on another control the person moved to on purpose, before the request arrived or while it waited, is left there until the palette is opened; one made while the palette was open is left there when it closes. While it holds the focus it draws the buttons' focus ring, `outline:2px solid #3A5FCC`, inset 2px (a click on its text focuses it too).

#### (b) Normal state

1. **Steer banner** (only when a steer/follow-up target is set) — `display:flex; align-items:center; gap:8px; margin-bottom:9px`:
   - pill: mono `9px; color:#8C4A2F; background:#F3E3D8; border-radius:4px; padding:2px 7px; letter-spacing:.06em; uppercase` → `steering → Connector audit` or `follow-up → Connector audit`
   - clear link: `font-size:11px; color:#8A8578; background:transparent; border:none; padding:0` · hover `color:#1E1D1B` → "send to assistant instead"
2. **Input shell** — `position:relative; display:flex; gap:9px; align-items:flex-end; border:1px solid #DCD6CB; border-radius:10px; background:#FFFDF9; padding:7px 7px 7px 11px`
   - `textarea rows=1`: `flex:1; resize:none; border:none; outline:none; background:transparent; font-family:inherit; font-size:14px; line-height:1.5; color:#1E1D1B; padding:8px 0; min-height:24px` — auto-grow on input.
   - **Model button**: `display:flex; align-items:center; gap:5px; font-family:mono; font-size:10px; color:#4A4842; background:#F5F2EC; border:1px solid #DCD6CB; border-radius:6px; padding:8px 9px; flex-shrink:0` · hover `border-color:#B9B3A6`; content = model id + chevron `▴`/`▾` (`font-size:8px; color:#8A8578`). `title="Chat model"`.
   - **Send button**: `padding:9px 16px; border-radius:7px; background:#1E1D1B; color:#F5F2EC; border:none; 13px/600` · hover `#37352F`.
   - No focus-ring is declared on the shell. Add `border-color:#B9B3A6` on `:focus-within` to match the picker hover — an acceptable, in-language addition.
   - _Shipped:_ a ghost xs **`Attach`** button sits left of the model button, with the draft chips in a strip above the textarea (§5.6). Below a 180px textarea the three controls wrap to a row of their own, and the model label elides at 150px — further when that row is narrower than the three, so `Send` never leaves the card (§8.7).
3. **Hint row** — `margin-top:9px; justify-content:space-between`, both mono `10px; color:#A39D91`: left `⏎ send · ⇧⏎ newline · ⌘K commands`, right `{spend} today`.

**Placeholder text** (state-dependent):

| Condition       | Placeholder                                        |
| --------------- | -------------------------------------------------- |
| no steer target | `Ask, or describe a job to run in the background…` |
| steer mode      | `Steer {run.short} mid-run…`                       |
| queue mode      | `Queue a follow-up after {run.short}…`             |

### 3.17 `ModelPicker` (popover above the composer)

- Click-catcher: `position:fixed; inset:0; z-index:39`.
- Panel: `position:absolute; bottom:calc(100% + 8px); right:0; width:272px; z-index:40; background:#FFFDF9; border:1px solid #CFC9BE; border-radius:9px; box-shadow:0 12px 32px rgba(30,29,27,.18); overflow:hidden`
- Header: `padding:9px 13px 7px; mono 8.5px; color:#A39D91; letter-spacing:.12em; uppercase; border-bottom:1px solid #F1ECE2` → "Chat model"
- Provider group head: `padding:8px 13px 3px; display:flex; align-items:center; gap:6px`; provider name `11px/600; #1E1D1B`; when the provider is disabled, an **off pill**: mono `8.5px; color:#8C2F1E; background:#F7E7DE; border-radius:4px; padding:1px 5px`.
- Model row: `display:flex; align-items:center; gap:8px; width:100%; text-align:left; font-family:mono; font-size:11px; border:none; padding:7px 13px; cursor:pointer`
  - selected: `color:#1E1D1B; background:#F1ECE2`; unselected `color:#4A4842; background:transparent`; hover `background:#F5F1E8`.
  - leading check span: `width:11px; color:#2E8B62; flex-shrink:0`, content `✓` or empty.
- Footer: `padding:8px 13px; border-top:1px solid #F1ECE2; background:#FAF7F1`; link mono `9.5px; color:#8A8578` · hover `#1E1D1B` → "Manage providers & keys ↗" (navigates to Settings → Models & keys).

### 3.18 `WorkPane` (the aside in `workMode`)

Header (46px, `padding:0 18px`): `Work` `13.5px/600` + mono `10px #8A8578` `{active} active · {done} done`; right group `gap:4`:

- **Full view** — `font-size:11px; color:#6E6A61; background:transparent; border:1px solid #DCD6CB; border-radius:5px; padding:3px 7px` · hover `color:#1E1D1B; background:#EAE5DA`
- **Collapse** — `background:transparent; border:none; color:#8A8578; font-size:15px; padding:2px 6px` · hover `#1E1D1B`; glyph `›`; `aria-label="Collapse work pane"`.

Body: `padding:14px`, lists `RunCard` for every run whose status ≠ `done`.

### 3.19 `RunCard` (aside)

```
border-radius:10px; overflow:hidden; margin-bottom:12px;
border:1px solid  (active ? #D5CFC3 : #DCD6CB)
background:        active ? #FFFDF9 : #F9F6F0
box-shadow:        active ? 0 1px 2px rgba(30,29,27,.05) : none
```

`active` = status is `running` **or** `paused`.

**Body** — `padding:14px 15px 12px` (dense `11px 13px 10px`)

- head row: `display:flex; align-items:flex-start; gap:8px`
  - `StatusDot` 7px, `margin-top:5px`
  - title `13.5px/600; line-height:1.4; letter-spacing:-.005em; text-wrap:pretty`
  - meta row `margin-top:6px; display:flex; flex-wrap:wrap; gap:8px; mono 10px; color:#8A8578` → `<StatusLabel>` (`color:<status color>; font-weight:500`) + free-text meta (`11m 04s · 5/8 steps · $0.41`)
- **Parallel work** block (only when `active`): `margin-top:13px; padding-top:12px; border-top:1px solid #EFEAE0`
  - header row `justify-content:space-between; margin-bottom:8px`, both mono `9px; color:#A39D91; letter-spacing:.12em; uppercase` → "Parallel work" / "now →"
  - lanes list `flex-col; gap:6px` — see `LaneBar` (compact) §3.21
  - note row `margin-top:10px; display:flex; align-items:center; gap:7px; font-size:11.5px; color:#6E6A61; line-height:1.45`; leading dot `6×6; margin-top:3px; background: blocked ? #C0432B : #2E8B62`
- **Files** block (when the run produced artifacts): `margin-top:12px; padding-top:11px; border-top:1px solid #EFEAE0`
  - label mono `9px; #A39D91; .12em; uppercase; margin-bottom:7px` → `Files · {n}`
  - rows `flex-col; gap:4px`; each: `display:flex; align-items:center; gap:8px; padding:6px 9px; border-radius:6px; background:#FAF7F1; border:1px solid #F1ECE2; width:100%; text-align:left` · hover `background:#FFFDF9; border-color:#D5CFC3`; `FileBadge` 17px + name `11.5px; #1E1D1B; ellipsis` + stamp mono `9px; #A39D91`.
  - shows at most 4; overflow link mono `9.5px; color:#8A8578; padding:3px 9px; text-align:left` · hover `#1E1D1B` → `+ {n} more in Library ↗`

**Action bar** — `display:flex; gap:6px; flex-wrap:wrap; padding:10px 15px` (dense `8px 13px`); `border-top:1px solid #EFEAE0; background:#FAF7F1`

- Live runs (status ≠ done/cancelled): `Pause`|`Resume`|`Start now`, `Steer`, `Queue follow-up`, `Jump to chat` as **secondary sm** buttons (`11.5px/500; color:#1E1D1B; background:#EFEAE0; border:1px solid #DCD6CB; border-radius:6px; padding:5px 10px` · hover `#E5DFD3`), plus `Cancel` as **danger ghost** (`color:#8C2F1E; background:transparent; border:1px solid #E3C9B8` · hover `#F7E7DE`).
- Terminal runs: mono `10px; #8A8578; flex:1` note + a single `Re-run` secondary sm button, row `display:flex; gap:9px; align-items:center; width:100%`.

Pause-button label logic: `paused → "Resume"`, `queued → "Start now"`, otherwise `"Pause"`. _Shipped (rev 32):_ otherwise the slot is empty — no `Pause` until a later design (PAUSE-OFF). `POST /v1/tasks/{id}/action` refuses `pause` with `409` and the chat's `/pause` sentence, and nothing moves, because a pause never stopped a run (its work went on and its completion wrote over `paused`); so a running card's bar starts with `Steer`. `Resume` stays for a row an earlier build left paused.

### 3.20 `StatusDot` / `StatusLabel`

| Status      | Label       | Text color | Dot fill    | Dot border | Pulse              |
| ----------- | ----------- | ---------- | ----------- | ---------- | ------------------ |
| `running`   | `RUNNING`   | `#2E8B62`  | `#2E8B62`   | —          | **yes** (`oaP 2s`) |
| `queued`    | `QUEUED`    | `#B5892C`  | transparent | `#B5892C`  | no                 |
| `paused`    | `PAUSED`    | `#3A5FCC`  | `#3A5FCC`   | —          | no                 |
| `done`      | `DONE`      | `#6E6A61`  | `#C9C2B5`   | —          | no                 |
| `cancelled` | `CANCELLED` | `#8A8578`  | transparent | `#8A8578`  | no                 |

Dot sizes: `6px` in the rail (border `1px`), `7px` in run cards and work-list rows (border `1.5px`, `margin-top:5px`). `StatusLabel` is always mono, `font-weight:500`, sized `10px` (card) / `9.5px` (list row) / `10.5px` (detail header).

### 3.21 `LaneBar` (parallel-work / timeline visualisation)

A horizontal Gantt lane. Two sizes.

|                 | Compact (aside run card)                                                                        | Wide (work detail Timeline)                            |
| --------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Row             | `display:flex; align-items:center; gap:8px`                                                     | `gap:11px`                                             |
| Label           | `width:70px; mono 9.5px; text-align:right; flex-shrink:0`                                       | `width:96px; mono 10.5px; text-align:right`            |
| Label color     | `#6E6A61` (blocked lane: `#8C4A2F`)                                                             | `#4A4842` (blocked lane: `#8C4A2F`)                    |
| Track           | `flex:1; height:8px; border-radius:4px; background:#EFEAE0; position:relative; overflow:hidden` | `height:16px; background:#F1ECE2`                      |
| Bar             | `position:absolute; top:0; bottom:0; border-radius:4px; left:{start}%; width:{end-start}%`      | same                                                   |
| Trailing detail | —                                                                                               | `width:88px; mono 9.5px; color:#8A8578; flex-shrink:0` |

**Bar color by lane state:**

| Lane state          | Color                                                       |
| ------------------- | ----------------------------------------------------------- |
| `done`              | `#2E8B62`                                                   |
| `run` (in progress) | `#B9B3A6`                                                   |
| `block`             | `#C0432B` while the app is blocked, `#2E8B62` once resolved |

**Pending overlay** (only for a `block` lane while blocked): `position:absolute; top:0; bottom:0; left:{end}%; width:{100-end}%; background: repeating-linear-gradient(90deg,#E3C9B8 0 3px, transparent 3px 6px)` — a 3px-on/3px-off amber hatch representing "not yet run, waiting on you".

Sample lane data shape: `{label:"review·3", start:40, end:74, state:"block", detail:"awaiting you"}` — `start`/`end` are percentages of the run's wall clock.

Timeline axis row (wide only): `display:flex; align-items:center; gap:11px; margin-bottom:7px` = a `96px` spacer, a `flex:1` `justify-content:space-between` row of three mono `9.5px #A39D91` labels (start / mid / "14:33 now"), and an `88px` spacer.

### 3.22 `FileBadge`

A colored rounded square holding a 2–3 letter mono uppercase abbreviation.

```
border-radius:4px (32px size: 7px); background:<kind color>; color:#fff;
display:flex; align-items:center; justify-content:center;
font-family:mono; font-weight:600; flex-shrink:0
```

| Size | Font              | Where                                                     |
| ---- | ----------------- | --------------------------------------------------------- |
| 14px | 6.5px, radius 3px | Run-report chip                                           |
| 16px | 6.5px             | Artifact picker rows                                      |
| 17px | 7px               | File rows, library rows, output rows, panel picker button |
| 19px | 8px               | Chat artifact card header                                 |
| 32px | 9.5px, radius 7px | Library detail header                                     |

| Kind                 | Badge                   | Background |
| -------------------- | ----------------------- | ---------- |
| `md` (document)      | `MD`                    | `#3A5FCC`  |
| `code`               | `RS` (language-derived) | `#2E8B62`  |
| `plan`               | `PLN`                   | `#B5892C`  |
| `term` (tool output) | `OUT`                   | `#6E6A61`  |
| `table`              | `CSV`                   | `#7A6BB8`  |
| `html`               | `WEB`                   | `#C0432B`  |
| `image`              | `IMG`                   | `#4A4842`  |

### 3.23 `FilePanel` (the aside when an artifact is open)

Header block (`position:relative; flex-shrink:0; border-bottom:1px solid #E2DDD3; background:#EEEBE4`):

- Row 1 — `display:flex; align-items:center; gap:7px; padding:9px 12px 7px`
  - `‹ Work` — `11.5px/500; color:#4A4842; background:transparent; border:1px solid #DCD6CB; border-radius:6px; padding:5px 9px; gap:4` · hover `background:#E5E1D8`
  - **Picker button** — `display:flex; align-items:center; gap:8px; flex:1; min-width:0; background:#FFFDF9; border:1px solid #DCD6CB; border-radius:7px; padding:6px 10px; text-align:left` · hover `border-color:#B9B3A6`; `FileBadge` 17px + name `12.5px/500; ellipsis` + chevron `9px; color:#8A8578` (`▾`/`▴`)
  - Close `›` — `background:transparent; border:none; color:#8A8578; font-size:15px; padding:2px 6px` · hover `#1E1D1B`; `aria-label="Close file panel"`
- Row 2 — tab strip, `display:flex; align-items:center; padding:0 12px`
  - `PanelTab`: `11.5px/500; padding:6px 10px; background:transparent; border:none; border-bottom:2px solid <INK|transparent>; color:<#1E1D1B|#8A8578>; margin-bottom:-1px`. Tabs: `Preview`, `Diff`, `History`.
  - Right: `Library ↗` — mono `9.5px; color:#8A8578; background:transparent; border:none; padding:4px 0; margin-left:auto` · hover `#1E1D1B`

**Artifact picker dropdown** (`pickerOpen`):

- catcher `position:fixed; inset:0; z-index:30`
- panel `position:absolute; top:calc(100% - 34px); left:12px; right:12px; z-index:31; background:#FFFDF9; border:1px solid #CFC9BE; border-radius:9px; box-shadow:0 12px 32px rgba(30,29,27,.18); max-height:340px; overflow-y:auto` (`.sc`)
- head `padding:8px 11px 6px; mono 8.5px; color:#A39D91; letter-spacing:.12em; uppercase; border-bottom:1px solid #F1ECE2` → `Library · {n} files`
- row `display:flex; align-items:center; gap:9px; padding:8px 11px; border:none; border-bottom:1px solid #F5F1E8; width:100%; text-align:left; background:<#F1ECE2 if current | transparent>`; `FileBadge` 16px + name `12px; ellipsis` + optional star `9.5px; #B5892C` + stamp mono `9px; #A39D91`.

**Panel body** (`padding:13px 14px 18px`, scrollable):

- Meta row `display:flex; align-items:center; gap:8px; margin-bottom:11px; flex-wrap:wrap`: mono `9.5px #8A8578` `{version} · {agent} ·` + run link (mono `9.5px; color:#3A5FCC; text-decoration:underline; border:none; background:transparent; padding:0`) + **small pin toggle** (`margin-left:auto; font-size:10.5px; border-radius:5px; padding:2px 8px`; pinned → `border:1px solid #E0CC9A; background:#F7EFDA; color:#7A5C15`; unpinned → `border:1px solid #DCD6CB; background:transparent; color:#4A4842`; label `★ Pinned` / `☆ Pin`).
  - _Shipped (rev 25):_ `Open` and `Reveal in Finder` (`Show in folder` off macOS) sit before the pin toggle as **ghost xs**, the three in one group that takes the `margin-left:auto` (`display:flex; gap:6px`); `Reveal` is drawn only inside the app's window, and neither until the artifact has been read.
  - _Shipped (rev 30):_ for a file written into a project the tab strip is `Preview` alone (no `Diff`, no `History`: it has no versions), the meta row reads `in the project` where a by-product reads `vN`, and `Open` is drawn only when the row's `openable` is true; `Reveal in Finder` is drawn as for any file. Its Preview's notes are §3.31's: a result file marked missing is read again, and a missing project's says the daemon's sentence.
- Then the tab content — the **compact** renderers of §3.25.

### 3.24 `WorkListRow` / `CompletedRow` (Work view left column)

- Active row (`rowStyle`): `display:block; width:100%; text-align:left; padding:11px 12px; border-radius:8px; margin-bottom:2px; border:1px solid <#CFC9BE if selected | transparent>; background:<#FFFDF9 if selected | transparent>`
  - inner: `display:flex; align-items:flex-start; gap:8px` — `StatusDot` 7px + column with title `13px/500; line-height:1.4; #1E1D1B; text-wrap:pretty` and meta row `margin-top:5px; gap:8px; mono 9.5px; #8A8578` (`StatusLabel` + meta).
- Section divider: `Completed today` — mono `9px; #A39D91; letter-spacing:.12em; uppercase; margin:16px 0 8px; padding:0 6px`.
- Completed row: same `rowStyle` box, inner `display:flex; align-items:center; gap:8px` — dot `6×6; #C9C2B5` + title `12px; #6E6A61; ellipsis; flex:1` + stamp mono `9.5px; #A39D91`.

### 3.25 Artifact preview renderers

Seven kinds, each with a **compact** (file panel) and **full** (library) variant. Shared shell: `border:1px solid #DCD6CB; border-radius:9px` (library: `10px`) `background:#FFFDF9; overflow:hidden`.

#### (a) Document (`md`)

|               | Compact                                                                                       | Full                                                          |
| ------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Padding       | `16px 17px`                                                                                   | `26px 30px`, `max-width:660px`                                |
| Title         | `15px/600/-.015em; line-height:1.4; margin-bottom:3px`                                        | `<h1>` `21px/600/-.02em; margin:0 0 4px`                      |
| Byline        | mono `9.5px; #8A8578; margin-bottom:13px`                                                     | mono `10.5px; #8A8578; margin:0 0 20px`                       |
| Body `<p>`    | `12.5px; line-height:1.65; #3A3833; margin:0 0 12px`                                          | `13.5px; line-height:1.7; #3A3833; margin:0 0 18px`           |
| Subhead       | `12.5px/600; margin-bottom:5px`                                                               | `<h2>` `14px/600; margin:0 0 8px`                             |
| `<ul>`/`<ol>` | `margin:0 0 12–13px; padding-left:17px; 12.5px; line-height:1.65; #3A3833`                    | `margin:0 0 18px; padding-left:20px; 13.5px; line-height:1.7` |
| Inline code   | mono `11px; background:#EFEAE0; border-radius:3px; padding:0 4px`                             | mono `12px; padding:1px 4px`                                  |
| Callout       | `border-left:2px solid #B5892C; padding:1px 0 1px 10px; 12px; line-height:1.6; color:#6E6A61` | `padding:2px 0 2px 12px; 13px; line-height:1.65`              |

#### (b) Code (`code`)

- Header strip: `display:flex; gap:8–10px; padding:8px 11px` (full `9px 14px`) `border-bottom:1px solid #EFEAE0; background:#FAF7F1; mono 9.5px` (full `10px`) `color:#6E6A61` — path (`flex:1; ellipsis`), then `+41` in `#2E8B62` and `−6` in `#C0432B` (full: pushed right with `margin-left:auto`).
- **Compact body:** `mono 10.5px; line-height:1.85; color:#3A3833; padding:6px 0; overflow-x:auto`; each line `padding:0 11px; white-space:pre`. No gutter.
- **Full body (`max-width:760px`):** `mono 11.5px; line-height:1.85; color:#3A3833`; each line is `display:flex` with
  - gutter `width:44px; text-align:right; padding-right:12px; flex-shrink:0; color:#B9B3A6` (added line: `#7EA98F`; removed: `#C99A8C`)
  - content `flex:1; padding-right:14px`
- **Diff line states (both sizes):** added → row `background:#F0F6F1`, text `#1E5C3C`; removed → row `background:#FBF0EC`, text `#8C2F1E`; context → no background, default text.

#### (c) Terminal / tool output (`term`)

```
border:1px solid #DCD6CB; border-radius:9|10px; background:#26241F; overflow:hidden
```

- Header: `display:flex; align-items:center; gap:7–8px; padding:8px 11px` (full `9px 14px`) `border-bottom:1px solid #37342D; mono 9.5px` (full `10px`) `color:#A8A297`; leading `6×6` dot `#2E8B62` (success) — use `#C0432B` for a non-zero exit; text `exit 0 · 1.4s`.
- Body: `padding:11px` (full `14px`) `mono 10.5px` (full `11.5px`) `line-height:1.8; color:#D8D3C8; overflow-x:auto`.
- The command echo line (`$ …`) is `color:#8A857A`.

#### (d) Table (`table`)

- Header row: `display:flex; mono 9px` (full `10px`) `color:#8A8578; letter-spacing:.05em` (full `.06em`) `text-transform:uppercase; border-bottom:1px solid #E2DDD3; background:#FAF7F1`; cells `padding:7px 11px` (full `9px 14px`).
- Data row: `display:flex; font-size:11.5px` (full `12.5px`) `border-bottom:1px solid #F1ECE2` (last row: none); cells `padding:8px 11px` (full `10px 14px`).
- Monospace is applied per-cell for identifier and numeric columns (`10.5px` compact / `11.5px` full); prose cells stay sans.
- Column weights via `flex`: compact `1.6 / 1 / .8`; full `2 / 1 / 1 / 1`.
- Boolean cells: `yes` → `#2E8B62`, `no` → `#C0432B`; plain `yes` in a non-status column stays default ink.

#### (e) Plan / checklist (`plan`)

- Container `padding:14px 15px` (full `18px 20px; max-width:620px`).
- Progress eyebrow: mono `9.5px` (full `10px`) `#8A8578; letter-spacing:.1em; uppercase; margin-bottom:11px` (full `14px`) → `5 of 8 complete`.
- List `flex-col; gap:9px` (full `11px`); each item `display:flex; gap:9px` (full `gap:10px; align-items:flex-start`).

| Step state                      | Box                                                                                                                                                  | Text                                                                                                           |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **complete**                    | `14×14` (full `15×15`) `border-radius:4px; background:#2E8B62; color:#fff; font-size:8px` (full `9px`) centered `✓`; `flex-shrink:0; margin-top:2px` | `12.5px` (full `13.5px`) `color:#8A8578; text-decoration:line-through`                                         |
| **blocked / awaiting approval** | same box, `border:1.5px solid #C0432B; background:transparent`                                                                                       | `color:#1E1D1B; font-weight:500` + trailing mono `9.5px` (full `10.5px`) `color:#8C4A2F` → `awaiting approval` |
| **pending**                     | same box, `border:1.5px solid #D5CFC3; background:transparent`                                                                                       | `color:#6E6A61`                                                                                                |

#### (f) Image (`image`)

Card `padding:11px` (full `14px; max-width:700px`); inner placeholder `height:220px` (full `340px`) `border-radius:6px; background:#EFEAE0; border:1px dashed #CFC9BE; flex-col; center; gap:5–6px` with mono `10px` (full `11px`) `#8A8578` filename and mono `9.5px` (full `10px`) `#A39D91` dimensions. Replace the placeholder with the real image (`max-width:100%; border-radius:6px`) when bytes are available; keep the dashed box as the loading/missing state.

_Shipped (rev 31):_ a `src` the browser fails to load swaps back to the dashed box with its own sentence, "The image could not be loaded — Export or Open opens it in its own app.", unless the caller passes a `failedNote`, which is drawn in its place — the Library detail and the chat file panel pass one for a result file the daemon marked missing (§3.31). The failed `src` is remembered with the `failedNote` it failed under: a different `src`, or the same one once that note changes (a row read again whose mark is cleared), gets a new attempt.

#### (g) HTML (`html`)

- Faux browser chrome: `display:flex; align-items:center; gap:7–8px; padding:7px 10px` (full `8px 12px`) `border-bottom:1px solid #EFEAE0; background:#FAF7F1`; three dots `7×7` (full `8×8`) `border-radius:50%; background:#D5CFC3; gap:3px` (full `4px`); filename mono `9.5px` (full `10px`) `#8A8578`.
- Content `padding:16px 17px` (full `26px 30px`): title `14.5px/600/-.015em` (full `19px`), meta mono `9.5px` (full `10.5px`) `#8A8578; margin-bottom:13px` (full `18px`).
- Bar chart: `display:flex; gap:4px` (full `5px`) `align-items:flex-end; height:70px` (full `96px`); bars `flex:1; border-radius:2px 2px 0 0` (full `3px 3px 0 0`); heights are `%`; primary bars `#3A5FCC`, de-emphasised bars `#C9C2B5`.

#### `DiffTab` (standalone, both sizes)

- Header: `display:flex; gap:8–10px; padding:8px 11px` (full `10px 14px`) `border-bottom:1px solid #EFEAE0; background:#FAF7F1; mono 9.5px` (full `10.5px`) `color:#6E6A61` → `v1 → v2`, then times in `#A39D91`, then `margin-left:auto` `+9` (`#2E8B62`) and `−2` (`#C0432B`).
- Lines: `mono 10.5px; line-height:1.85; padding:5px 0` (full `11.5px; line-height:1.9; padding:6px 0`); each line `padding:0 11px` (full `0 14px`); context `color:#8A8578`; added `background:#F0F6F1; color:#1E5C3C`; removed `background:#FBF0EC; color:#8C2F1E`. Compact adds `white-space:pre` and the container `overflow-x:auto`.

#### `HistoryTab` / `VersionRow`

List `flex-col; gap:7px` (full `8px; max-width:660px`).

```
display:flex; align-items:flex-start; gap:10px (full 12px);
padding:10px 12px (full 12px 14px); border-radius:8px (full 9px);
border:1px solid  (index 0 ? #CFC9BE : #E2DDD3)
background:        index 0 ? #FFFDF9 : #F9F6F0
```

- version label: mono `10.5px` (full `11px`) `/500; color:#1E1D1B; width:24px` (full `26px`) `flex-shrink:0` → `v2`
- note: `12px` (full `12.5px`) `color:#1E1D1B; line-height:1.5`
- author: mono `9px` (full `9.5px`) `color:#8A8578; margin-top:2px` (full `3px`)
- timestamp: mono `9.5px` (full `10px`) `color:#8A8578; flex-shrink:0`

Versions are listed **newest first**; index 0 gets the raised treatment.

### 3.26 Work detail header + actions

- `<h2>` `20px/600/-.02em; line-height:1.3; text-wrap:pretty; margin:0`
- meta row `margin-top:8px; display:flex; flex-wrap:wrap; gap:10px; mono 10.5px; color:#8A8578`: `StatusLabel` + run id + meta + `started 14:22:41`
- action group `margin:16px 0 22px; display:flex; gap:6px; flex-wrap:wrap` — **secondary md** buttons: `12px/500; color:#1E1D1B; background:#EFEAE0; border:1px solid #DCD6CB; border-radius:6px; padding:6px 11px` · hover `#E5DFD3`; `Cancel run` uses the danger ghost (`#8C2F1E` / `#E3C9B8` / hover `#F7E7DE`).
- **Terminal banner** (replaces the actions when the run finished/was cancelled): `display:flex; gap:11px; align-items:center; padding:11px 14px; border-radius:8px`
  - done → `background:#E3F0E8; border:1px solid #CBE0D3`; text `12.5px; color:#1E5C3C; flex:1` → `Finished · {note}`
  - cancelled → `background:#F7E7DE; border:1px solid #E9D3C6`; text `12.5px; color:#8C2F1E; flex:1` → "Cancelled by you · no further steps will run"
  - trailing buttons `Jump to chat`, `Re-run`: `12px/500; color:#1E1D1B; background:#FFFDF9; border:1px solid #DCD6CB; border-radius:6px; padding:6px 11px` · hover `#EFEAE0`

### 3.27 `SectionCard` (Timeline / Output / Event log)

```
border:1px solid #DCD6CB; border-radius:10px; background:#FFFDF9;
overflow:hidden; margin-bottom:16px
```

- Header (Output/Event log): `padding:12px 16px; border-bottom:1px solid #EFEAE0; mono 9.5px; color:#8A8578; letter-spacing:.12em; text-transform:uppercase`.
- Timeline card instead uses `padding:16px 18px` with the same eyebrow inline (`margin-bottom:12px`).
- Empty state: `padding:14px 16px; font-size:13px; color:#8A8578; line-height:1.6` (Timeline's empty state has no extra padding since the card is already padded).
- **Output row**: `display:flex; align-items:center; gap:10px; padding:11px 16px; border:none; border-bottom:1px solid #F1ECE2; background:transparent; width:100%; text-align:left` · hover `background:#FAF7F1`; `FileBadge` 17px + name `12.5px; #1E1D1B; flex:1` + stamp mono `10px; #8A8578`.
- _Shipped (rev 30):_ Work's detail draws one more card after **Output**, titled `Written in the project`, with one **Output row** per file the run wrote into its project (`GET /v1/artifacts?task_id=&in_project=true&include_missing=true` — a file the daemon marked missing included, which opening it reads again — up to 500; past that the card says how many more the Library holds), drawn only when there are some. **Output** lists the run's by-products only (storage design R38); when the run wrote only into its project its empty state reads "Nothing else produced. The files this run wrote are in the project, below."
- **Event row**: `display:flex; align-items:center; gap:10px; padding:7px 16px` (list wrapper `padding:6px 0`); `LogTag` + text `12px; color:#4A4842; flex:1; ellipsis` + time mono `9.5px; color:#A39D91`.

### 3.28 `LogTag`

```
font-family:mono; font-size:9px; letter-spacing:.08em; text-transform:uppercase;
border-radius:4px; padding:2px 6px; width:58px; text-align:center; flex-shrink:0
```

| Tag                   | Color     | Background |
| --------------------- | --------- | ---------- |
| `tool`                | `#8C4A2F` | `#F3E3D8`  |
| `steer`               | `#3A5FCC` | `#E4EAFA`  |
| `artifact`            | `#5B4B9A` | `#E9E5F5`  |
| `spawn`               | `#2E8B62` | `#E3F0E8`  |
| `run` / anything else | `#6E6A61` | `#EFEAE0`  |

The fixed `58px` width keeps the message column aligned — keep it.

### 3.29 `KindFilterChip` (Library)

```
font-size:11px; padding:4px 9px; border-radius:99px; cursor:pointer;
border:1px solid (selected ? #1E1D1B : #DCD6CB);
background:          selected ? #1E1D1B : transparent;
color:               selected ? #F5F2EC : #4A4842;
```

Kinds: `All`, `Docs`, `Code`, `Output`, `Data`, `Media`, `Plans` — mapping to artifact kinds: Docs→`md`, Code→`code`, Output→`term`, Data→`table`, Media→`image`+`html`, Plans→`plan`.

_Shipped (rev 30, storage design Stage 2):_ one more chip, `Results in the project`, at the row's right end (`margin-left:auto`), switches the list's side: off (the default), the by-products — drafts, pictures, hand-offs, uploads and every file saved in a conversation with no project; on, the files agents wrote into a project (`GET /v1/artifacts?in_project=true&include_missing=true`: a file the daemon marked missing is listed too, §3.30). It is a query, not a filter of the loaded page, so the header's count is the side's own; the kind chips still filter what is loaded. The results side's empty state reads "No files written into a project yet. A file an agent writes in your project's folder is listed here."

### 3.30 `LibraryRow`

```
display:flex; align-items:center; gap:10px; padding:9px 10px; border-radius:8px;
border:1px solid (active ? #CFC9BE : transparent);
background:        active ? #FFFDF9 : transparent;
width:100%; text-align:left
```

`FileBadge` 17px; then a column: name row (`display:flex; align-items:center; gap:6px`) with name `12.5px/500; #1E1D1B; ellipsis` and optional star `10px; #B5892C`; subtitle mono `9.5px; #8A8578; margin-top:3px; ellipsis` → `review_agent · connector audit · 2m ago`.

_Shipped (rev 30):_ a result file's row is named by its path in the project, carries a neutral `project` tag after the name, and its subtitle starts with the project's folder name, since the Library lists every project's results. A row the daemon marked missing (`missing`) carries a warn-tone `missing` tag after it; a read that finds the file clears the mark on the daemon, and the tag goes the next time the rows are read — at once after the Preview's text read, which re-reads the row and the lists; after an image's load, an `Open` or an `Export`, at the list's next refresh. The `FileBadge`'s code abbreviation is the derived extension only when it holds letters and digits alone, else `SRC`, and every name an agent chose is drawn escaped.

### 3.31 Library detail header

- `display:flex; align-items:flex-start; gap:12px`
- `FileBadge` 32px
- `<h2>` `17px/600/-.015em; margin:0`
  - _Shipped (rev 26):_ a `summary` that is not blank after trimming is drawn on one line between the `<h2>` and the meta row — `12px; color:#8A8578; margin-top:4px`, cut with an ellipsis, the full text on its `title` tooltip, plain text (no markdown). For a `file_write` artifact it is the path the file was written as (`notes/tea.md`, `Makefile`, `pkg/__init__.py`), which the stored name (`01-makefile-1a2b3c4d.bin`) may not show. No line for a `null` or blank summary; the list row is unchanged.
- meta row `margin-top:6px; display:flex; flex-wrap:wrap; gap:10px; mono 10px; color:#8A8578`: version, agent, run link (`color:#3A5FCC; text-decoration:underline; background:transparent; border:none; padding:0; font-size:10px`), time.
- action group `display:flex; gap:6px; flex-shrink:0`: **Pin toggle** (`11.5px; border-radius:6px; padding:5px 10px`; pinned → `border:1px solid #E0CC9A; background:#F7EFDA; color:#7A5C15`; unpinned → `border:1px solid #DCD6CB; background:transparent; color:#4A4842`), then `Export` and `Reveal` as **ghost sm** (`11.5px; color:#4A4842; background:transparent; border:1px solid #DCD6CB; border-radius:6px; padding:5px 10px` · hover `#EFEAE0`).
  - _Shipped (rev 25):_ `Pin`, `Export`, `Open`, `Reveal in Finder`. The design's `Reveal` button always opened the file in its default app (`POST /v1/files/{id}/open`), so it is labelled `Open`; `Reveal in Finder` — `Show in folder` off macOS — is a fourth **ghost sm** that shows the file in its folder through the daemon's `POST /v1/files/{id}/reveal` (by the file's id; the shell's `reveal_path` command until Q06), drawn only inside the app's window, never in the Vite preview. A refusal (a file gone, or not in an OpenAlpaca store) is the daemon's own sentence, shown as the toast.
  - _Shipped (rev 30):_ for a file written into a project the meta row reads a `project` tag and the project's folder name (the full root on its tooltip) where a by-product reads `vN of M`; the tab strip is `Preview` alone (no History or Diff — the file has no versions); `Open` is drawn only when the row's `openable` is true, and the daemon refuses to open any other kind (`409 OPEN_NOT_OFFERED`); `Export` saves the file under its base name (`main.rs`, not `src/main.rs`); `Reveal in Finder` admits a file under the root of a project `projects/` records, unless that project is missing, and its refusal reads "{path} is not in an OpenAlpaca store or one of your projects, so it is not shown in its folder." — for a file of a missing project, "{root}: this project's folder is gone or has moved; re-point the project to read its files.": the check is the daemon's own (`store::revealable_path`, run by `POST /v1/files/{id}/reveal` since Q06): a missing project's file is `410 ARTIFACT_PROJECT_MISSING`, the same answer and sentence `Open`, `Export` and the Preview show, and any other refusal is `409 REVEAL_REFUSED` with its sentence. The daemon decides `Open` again on what the file resolves to, so a result file replaced by a folder or by a link to a script is refused `409 OPEN_NOT_OFFERED` though `openable` said yes; a by-product is opened at its file in the store, resolved inside its own folder there, so a link out of that folder is refused, and is decided again the same way, so one whose stored file resolves to a kind the Library does not keep — a link to a script in its folder — is refused `409 OPEN_NOT_OFFERED`, and one stored as `.bin` reads `openable` false, so `Open` is not drawn; and a file no longer there — a by-product, or a result file in its present project — is `410 ARTIFACT_GONE`. Each refusal is the toast. The Preview of a result file marked missing reads it again (a text kind's fetch; an image's load is its read): found, it is drawn; a text kind not found says "This file is no longer at {path} in the project. Its row is kept, and the file is shown again once it is back."; an image that does not load — a load tells the app no status — says "This file could not be read the last time it was asked for: it was not at its path in the project, or the project's folder is gone or has moved. Its row is kept, and the image is loaded again the next time this preview is opened." in place of the placeholder's own "Export or Open opens it", since Export and Open fail the same way, and an open preview tries the image again when the row comes back unmarked (§3.25f); a kind the Preview does not read says the same first sentence and then what it is — "Binary file, 2.0 KB." or "Too large to preview here (512.0 KB)." — naming neither Export nor Open. Every toast and note that names the file draws the name escaped.
- Tab strip: `display:flex; gap:2px; margin-top:16px; border-bottom:1px solid #E2DDD3`; `ArtifactTab` = `12.5px/500; padding:8px 13px; background:transparent; border:none; border-bottom:2px solid <INK|transparent>; color:<#1E1D1B|#8A8578>; margin-bottom:-1px`.

### 3.32 Settings components

- **SectionNavItem**: `display:flex; align-items:center; gap:8px; padding:7px 9px; border-radius:7px; border:none; font-size:12.5px; text-align:left; background:<#E5E1D8 if active | transparent>; color:<#1E1D1B|#4A4842>; font-weight:<500|400>`; optional trailing count mono `10px; opacity:.55`.
- **Page head**: `<h2>` `19px/600/-.02em; margin:0 0 4px`; blurb `13px; color:#6E6A61; line-height:1.6; margin:0 0 22px`.
- **StatusCard** (Connection): `border:1px solid #DCD6CB; border-radius:10px; background:#FFFDF9; padding:16px 18px`
  - head row `gap:10px`: dot `8×8; #2E8B62` + `13.5px/600` title + mono `10.5px; #8A8578; margin-left:auto` uptime
  - grid `display:grid; grid-template-columns:repeat(3,1fr); gap:14px; margin-top:16px`; each cell = eyebrow (mono `9px; #A39D91; letter-spacing:.1em; uppercase; margin-bottom:4px`) + value (mono `12px`)
  - buttons `margin-top:16px; gap:6`: primary-muted (`11.5px; #1E1D1B; background:#EFEAE0; border:1px solid #DCD6CB; border-radius:6px; padding:5px 10px` · hover `#E5DFD3`) and ghost (`transparent; color:#4A4842` · hover `#EFEAE0`)
- **StatCard** (Today): title `13.5px/600; margin-bottom:12px`; stats row `display:flex; gap:26px`; value `19px/600`; label mono `9.5px; #8A8578; margin-top:2px`; progress bar `height:6px; border-radius:3px; background:#EFEAE0; margin-top:14px; overflow:hidden` with fill `width:{pct}%; height:100%; background:#2E8B62; border-radius:3px`.
- **ListCard**: `border:1px solid #DCD6CB; border-radius:10px; background:#FFFDF9; overflow:hidden`
  - optional add bar: `display:flex; justify-content:flex-end; padding:10px 14px; border-bottom:1px solid #F1ECE2; background:#FAF7F1` with a **primary dark sm** button (`11.5px/500; color:#F5F2EC; background:#1E1D1B; border:none; border-radius:6px; padding:5px 11px` · hover `#37352F`)
  - row: `display:flex; align-items:center; gap:12px; padding:13px 16px; border-bottom:1px solid #F1ECE2`
    - name `13px/500` + optional `SettingsTag`
    - desc `12px; color:#6E6A61; margin-top:3px; line-height:1.5`
    - optional model chips row `margin-top:8px; display:flex; gap:5px; flex-wrap:wrap`
    - meta mono `10px; color:#A39D91; flex-shrink:0`
    - `Toggle`
- **SettingsTag**: mono `9px; letter-spacing:.06em; uppercase; border-radius:4px; padding:2px 6px`

| Tag value                 | Color     | Background |
| ------------------------- | --------- | ---------- |
| `unwired`, `warn`         | `#8C2F1E` | `#F7E7DE`  |
| `asks`                    | `#8C4A2F` | `#F3E3D8`  |
| `live`, `active`          | `#1E5C3C` | `#E3F0E8`  |
| anything else (`default`) | `#4A4842` | `#EFEAE0`  |

- **ModelChip**: `font-family:mono; font-size:10px; padding:3px 8px; border-radius:99px; border:1px solid <INK|#DCD6CB>; background:<INK|transparent>; color:<#F5F2EC|#4A4842>` · hover `border-color:#B9B3A6`. Selected chips are prefixed with `✓ `. Clicking a chip sets the chat model and fires a toast.
- **Toggle**: track `width:34px; height:19px; border-radius:99px; border:1px solid <#2E8B62 on | #D5CFC3 off>; background:<#2E8B62 | #EFEAE0>; display:flex; align-items:center; padding:0 2px; justify-content:<flex-end | flex-start>`; knob `width:13px; height:13px; border-radius:50%; background:#FFFDF9; display:block`. (No transition declared; `justify-content` is the on/off mechanism — a `transform` transition is a safe refinement.)
- **Log row**: `display:flex; align-items:center; gap:10px; padding:8px 14px; border-bottom:1px solid #F5F1E8`; `LogTag` + text **mono** `11px; color:#4A4842; ellipsis; flex:1` + time mono `9.5px; #A39D91`. (Note: the settings log row uses mono for the message; the work-detail event row uses sans.)

### 3.33 `CommandPalette`

- Overlay: `position:absolute; inset:0; background:rgba(30,29,27,.28); display:flex; align-items:flex-start; justify-content:center; padding-top:120px; z-index:50`. Clicking the overlay itself (not a child) closes it.
- Dialog: `width:560px; border-radius:12px; background:#FFFDF9; border:1px solid #CFC9BE; box-shadow:0 18px 50px rgba(30,29,27,.22); overflow:hidden`
- Head: `display:flex; align-items:center; gap:10px; padding:14px 16px; border-bottom:1px solid #EFEAE0`
  - `⌘K` mono `11px; color:#A39D91`
  - input `flex:1; border:none; outline:none; background:transparent; font-family:inherit; font-size:14px; color:#1E1D1B`; placeholder `Run a command, steer a task, find an artifact…`; **autofocused on mount**
  - `esc` mono `10px; color:#A39D91`
- Body: `padding:8px`
- Row: `display:flex; align-items:center; gap:11px; padding:9px 10px; border-radius:7px; border:none; background:transparent; width:100%; text-align:left` · hover `background:#F1ECE2`
  - group label mono `9px; letter-spacing:.08em; uppercase; color:#8A8578; width:66px; flex-shrink:0`
  - label `13px; color:#1E1D1B; flex:1`
  - shortcut mono `10px; color:#A39D91`

Commands shipped in the design (group / label / key):

| Group   | Label                         | Key      | Action                                                         |
| ------- | ----------------------------- | -------- | -------------------------------------------------------------- |
| Run     | New background job            | `⌘N`     | close palette, go to chat                                      |
| Steer   | Steer connector audit         | `⌘⇧S`    | close, go to chat, set steer target to the running run         |
| Approve | Approve pending shell_execute | `↵`      | close, resolve the pending confirmation as approved            |
| Go      | Work — all runs               | `⌘2`     | close, `view = work`                                           |
| Go      | Library — artifacts           | `⌘3`     | close, `view = library`                                        |
| Find    | connector-audit-findings.md   | _(none)_ | close, `view = library`, open that artifact on the Preview tab |
| View    | Toggle compact density        | `⌘⇧D`    | close, flip `dense`                                            |
| Go      | Settings — skills & plugins   | `⌘,`     | close, `view = settings`, `secId = skills`                     |

Only `⌘K` and `esc` are actually bound in the design; the other key hints are **display-only** and must be wired for real (`⌘1` for chat is implied but absent). No filtering-as-you-type is implemented in the export — implement substring match over `group + label`.

_Shipped (N-GUI-3):_ the `Approve` row's `↵` is the palette list's own key — Enter runs the highlighted row — and no window binding approves. The highlight belongs to a row and its target (the request an `Approve` row was drawn for, the run a `Steer` row steers), not to a position: as rows come and go it stays on its row, and when its row or target is gone nothing is highlighted, and Enter does nothing, until an arrow key, Home, End, the pointer or a new query chooses again. An `Approve` row approves only while its request is still the one pending; otherwise Enter or a click on it does nothing. The ↵ that confirms an input method's text never runs a row.

_Shipped (N-GUI-3b):_ an `Approve` row runs only after a deliberate choice (Astra's decision of 2026-12-01 under the owner's delegation). Opening the palette, a query edit, a query that leaves it the only row, and its arriving never highlight it: when it would be the first row nothing is highlighted (no `aria-activedescendant`) and ↵ does nothing, even if other rows follow it. ↓ from there highlights the first row, and ↓, ↑, Home or End highlight the `Approve` row on purpose, bound to its request; the pointer resting on it draws the row's hover but does not highlight it, and a click on it runs it. A query edit clears that choice; rows coming and going leave it while its request's row is still there, and a row for another request with the same label is not it. A held ↵'s repeat never runs it. A key that belongs to an input method (`isComposing`, or keyCode 229) moves no highlight and runs no row, on any row. Other rows keep the first-row highlight and the pointer's.

### 3.34 `Toast`

```
position:absolute; right:20px; bottom:20px; z-index:60;
display:flex; align-items:center; gap:10px;
background:#1E1D1B; color:#F5F2EC; border-radius:9px; padding:10px 14px;
box-shadow:0 8px 24px rgba(30,29,27,.25); max-width:380px
```

- dot `6×6; border-radius:50%; background:#7FC79A; flex-shrink:0`
- text `12.5px; line-height:1.45`
- Auto-dismisses after **2600 ms**; a new toast clears the pending timer (single-slot, no stack).

- **StopDaemonDialog** (Connection, §5.5's third overlay — _not in the design; built to the existing tokens_): the palette's veil and dialog shell (`rgba(30,29,27,.28)`, z-50, dismissed only on the veil itself; `rounded-4xl`, popover border, dialog shadow), 520px wide. Title `13.5px/600` "Stop the OpenAlpaca daemon?"; body paragraphs `12.5px; line-height:1.6; secondary`, saying what a stop costs and nothing more (nothing drained but an attachment's text extraction, given up to about ten seconds — rev 44; running workflows come back `interrupted` with Rerun; typed interjections kept as follow-ups; a streaming reply lost; a pending approval dropped; nothing deleted; connector users meet silence — shown only when a connector is running). One mono `11px` count line from `GET /v1/status.busy` ("Right now: 2 workflows running · …"), or a generic "cannot tell" line when the daemon served none. Actions right-aligned: `Cancel` (secondary sm, **default focus**, Escape) and `Stop daemon` (the existing **danger ghost** — no filled danger variant is added, T25), disabled until the dialog's fresh status read has settled and while the stop is in flight. No typed word (T33).
- **Stopped state** (Connection card): the `StatusCard` dot takes the muted token (`#8A8578`), never the error red; title `Daemon stopped` / `Daemon stopped from elsewhere`; meta `stopped <relative time>`; `Start daemon` (secondary sm) replaces `Reconnect`, and `Stop daemon…` (ghost sm) is hidden. **A stop from this window is titled by what the shell's wait concluded, not by the request:** from the shutdown POST until `await_daemon_stopped` answers the title is `Stopping the daemon…`, the meta `waiting for the process to exit`, and the button reads `Stopping…` and is disabled — the old process can hold its single-instance lock for up to 15 s, and a daemon started in that tail loses the lock race and exits. Then `Daemon stopped`, or `Daemon did not stop` / `Daemon exited, lock still held` / `Daemon stop not confirmed` with meta `stop asked <relative time>` (and `Start daemon` enabled again). The rail's `ConnectionRow` says the same in its own words: `stopping`, `stopped`, `still running`, `lock still held`, `stop unconfirmed`.
- **PATH line** (Connection, _not in the design; built to the existing tokens_; Q21): under the status card's buttons, one `GapNote` (faint mono) for a daemon this run of the app spawned — `This daemon's PATH is your login shell's, read when the app started (<ms> ms).`, or `This daemon's PATH is the app's fallback list: <the shell's reason> (<ms> ms).` — from the shell's `daemonPath` on the connection; nothing for a daemon the app did not spawn this run, or while the daemon is stopped. _Rev 36 (N-DAEMON-2):_ when the shell passed variables beside the `PATH` (`daemonPath.passedKeys`), the login shell's sentence goes on: `Also passed from your login shell, as daemon.toml's [daemon.env] passthrough_keys lists: <names, comma-separated>.` — the names only, never a value. _Rev 40 (CAPTURE-RETRY):_ for `daemonPath.source` `login-shell-noninteractive` the first sentence reads `This daemon's PATH is your login shell's without its interactive startup files (such as ~/.zshrc), read when the app started (<ms> ms): run interactively, your shell ended before it printed its environment.`, the passed variables' sentence after it as for the login shell's. The `PATH` itself is never drawn.
- **Project card** (Connection, _not in the design; built to the existing tokens_): a `Card` titled `Project` with the window's project on the right in mono `text-xs-plus`, muted — the root `GET /v1/status.project_root` resolved the window's path to, the stored path until the daemon answers, `none` with no project. One mono field (`workspace path`), `Use` (primary sm; `Using…` while `POST /v1/workspaces` is out) and `Clear` (ghost sm). `Use` keeps the root the daemon answered — the nearest recorded project or git repository at or above it, else the folder itself — and the project's id, never the typed text; a refusal is the daemon's sentence in `#8C2F1E` under the field, and the window's project stays. Faint mono notes: a stored path in no project says so and what to do (its folder may have moved: `Use` its new folder, or `Re-point…` its project below; if the folder is still there, `Use` makes it one); where a run's files go — the home store with no project, `projects/` in the home store with one, never the project folder. _Shipped (rev 28):_ a window whose root the daemon reads as no project, and that holds the project's id, reads the Projects list once and, when that id is listed at another root — re-pointed from the CLI or another window — takes the new root and says so in a toast (`This window's project was re-pointed to <root>: its turns go there now.`); a root an earlier build stored carries no id and stays.
- **Projects list** (Connection, under the Project card): a `Projects` title (`13.5px/600`) over a `ListCard` with no add bar; one `ListRow` per project from `GET /v1/workspaces` — the root as the name (mono, wrapping), its folder name under `projects/` as the meta, a `missing` tag (warn tone) with the sentence that its data is kept when the root is not a directory or no longer leads to itself — renamed by case only, or moved with a link left at the old path (ST-7, ST-23), a `this window` tag (live tone) on the project the window's turns go to, and `Re-point…` and `Delete data…` (ghost sm) as the control. Loading, failure and the empty list are `ListState`'s three rows.
- **RepointProjectDialog** (`Re-point…`): `StopDaemonDialog`'s veil and shell, 520px. Title `Re-point this project`; one paragraph naming the recorded root in mono (`Its folder is gone or has moved from …` when missing); a mono `text-2xs-plus` line (as `StopDaemonDialog`'s count line) from a fresh `GET /v1/workspaces?path=<root>` (`Recorded there: 2 conversations · 40 messages · 3 runs · 4 files.`), `Counting what is recorded there…` until it settles; a line when runs there are in flight; the folder field (**default focus** — a re-point deletes nothing) with `Choose…` (ghost sm, the native folder picker) and the relative-path sentence. Actions: `Cancel` (secondary sm; Escape) and `Re-point` (**primary sm**, not the danger ghost), off until the count has settled, after a count that could not be read (the line says why), while a run is queued, running or paused there (`queued_tasks` + `active_tasks`; the daemon refuses each), and for a relative path or the project's own root. _Shipped (rev 28):_ when the count's answer names another project, or none — a safeguard, since the daemon matches a listed root to its own project first — the dialog draws a sentence in its place saying a re-point would move that project, or nothing, and `Re-point` stays off. A refusal (`WORKSPACE_EXISTS` names both ways out, ST-20 — onto a path of another project's unfinished re-point, the daemon's next start that finishes it; `WORKSPACE_BUSY` for a queued run too, or a project re-pointed or deleted meanwhile) is the daemon's sentence in `#8C2F1E`, and the dialog stays open.
- **DeleteProjectDataDialog** (`Delete data…`): the same shell, 560px. Title `Delete this project's data?`; two paragraphs — what goes (conversations, runs, by-products, uploads, every owner's memory notes, the folder under `projects/`), and that the project's own folder is never touched and this cannot be undone. The plan comes from a dry run sent on open and is drawn as served: a mono count line (`Deletes 2 conversations · …`), a line for what another conversation keeps (`— a by-product as its newest version only` only when a by-product is kept), and the daemon's entries — a `delete` (warn) or `keep` (neutral) tag, the entry in mono, what it holds, its retention class. Actions: `Cancel` (secondary sm, **default focus**, Escape) and `Delete data` (the existing **danger ghost**), off until the plan has arrived and while the delete is in flight. No typed word. A refusal (`WORKSPACE_BUSY`) is the daemon's sentence, and the dialog stays open. A delete answered with `removed.project_folder: false` (a memory partition not dropped, a folder removal that stopped part-way, or a folder already gone — the answer does not say which) closes the dialog with the toast `OpenAlpaca could not finish removing the data of <root>; run Delete data… again to finish.`, and the window keeps the project. _Shipped (rev 28):_ a plan whose project is not the card's (the same safeguard) is not drawn; one sentence in `#8C2F1E` names that project, and `Delete data` stays off.

### 3.35 Button catalogue (consolidated)

| Variant                                       | Bg          | Border        | Text      | Radius | Padding                | Size/Weight       | Hover                  |
| --------------------------------------------- | ----------- | ------------- | --------- | ------ | ---------------------- | ----------------- | ---------------------- |
| **Primary block** (Approve)                   | `#1E1D1B`   | none          | `#F5F2EC` | 7      | `11px`                 | 13/600            | `#37352F`              |
| **Primary md** (Send)                         | `#1E1D1B`   | none          | `#F5F2EC` | 7      | `9px 16px`             | 13/600            | `#37352F`              |
| **Primary sm** (Open, Add provider)           | `#1E1D1B`   | none          | `#F5F2EC` | 6      | `5px 11px`             | 11.5/500          | `#37352F`              |
| **Secondary md**                              | `#EFEAE0`   | `1px #DCD6CB` | `#1E1D1B` | 6      | `6px 11px`             | 12/500            | `#E5DFD3`              |
| **Secondary sm**                              | `#EFEAE0`   | `1px #DCD6CB` | `#1E1D1B` | 6      | `5px 10px`             | 11.5/500          | `#E5DFD3`              |
| **Secondary xs** (running pill)               | `#EFEAE0`   | `1px #DCD6CB` | `#1E1D1B` | 6      | `4px 9px`              | 11.5/400          | `#E5DFD3`              |
| **Ghost sm**                                  | transparent | `1px #DCD6CB` | `#4A4842` | 6      | `5px 10px`             | 11.5/400          | `#EFEAE0`              |
| **Ghost xs**                                  | transparent | `1px #DCD6CB` | `#4A4842` | 5      | `3px 8px`              | 11/400            | `#EFEAE0`              |
| **Ghost 2xs** (Full view)                     | transparent | `1px #DCD6CB` | `#6E6A61` | 5      | `3px 7px`              | 11/400            | `#EAE5DA` + `#1E1D1B`  |
| **Outline on raised** (Jump/Re-run in banner) | `#FFFDF9`   | `1px #DCD6CB` | `#1E1D1B` | 6      | `6px 11px`             | 12/500            | `#EFEAE0`              |
| **Danger ghost** (Cancel · Stop daemon, T25)  | transparent | `1px #E3C9B8` | `#8C2F1E` | 6      | `5–6px 10–11px`        | 11.5–12/500       | `#F7E7DE`              |
| **Bare link**                                 | transparent | none          | `#8A8578` | —      | `0` or `4px 0`         | 9.5–11px          | `color:#1E1D1B`        |
| **Icon/glyph** (`›`)                          | transparent | none          | `#8A8578` | —      | `2px 6px`              | 15px              | `color:#1E1D1B`        |
| **Pin (off)**                                 | transparent | `1px #DCD6CB` | `#4A4842` | 5–6    | `2px 8px` / `5px 10px` | 10.5/11.5         | —                      |
| **Pin (on)**                                  | `#F7EFDA`   | `1px #E0CC9A` | `#7A5C15` | 5–6    | same                   | same              | —                      |
| **Chip (off)**                                | transparent | `1px #DCD6CB` | `#4A4842` | 99     | `3px 8px` / `4px 9px`  | mono 10 / sans 11 | `border-color:#B9B3A6` |
| **Chip (on)**                                 | `#1E1D1B`   | `1px #1E1D1B` | `#F5F2EC` | 99     | same                   | same              | —                      |

No `:focus-visible` styling exists in the design. **Add one** for accessibility — recommended: `outline:2px solid #3A5FCC; outline-offset:2px` — and note it as an intentional addition.

### 3.36 `Tab` (two sizes)

```
font-family:inherit; font-weight:500; background:transparent; border:none;
border-bottom:2px solid (active ? #1E1D1B : transparent);
color:(active ? #1E1D1B : #8A8578); cursor:pointer; margin-bottom:-1px;
```

- Panel tabs: `font-size:11.5px; padding:6px 10px`
- Library tabs: `font-size:12.5px; padding:8px 13px`
  The `margin-bottom:-1px` overlaps the container's `1px` bottom border so the active underline sits flush.

---

## 4. Interaction spec

Transcribed from the `class Component extends DCLogic` block. This is the complete stateful behaviour of the design.

### 4.1 Editor props (canvas-only; become real data)

| Prop              | Type    | Default | Real-world source                                                                  |
| ----------------- | ------- | ------- | ---------------------------------------------------------------------------------- |
| `pendingApproval` | boolean | `true`  | a live `confirmation_requested` SSE event / `tool_confirmation_requested` WS event |
| `workPaneOpen`    | boolean | `true`  | user preference (persist)                                                          |
| `compactDensity`  | boolean | `false` | user preference (persist)                                                          |

### 4.2 State inventory

| Key               | Type                                          | Initial               | Meaning                                                   |
| ----------------- | --------------------------------------------- | --------------------- | --------------------------------------------------------- |
| `view`            | `"chat" \| "work" \| "library" \| "settings"` | `"chat"`              | active top-level view                                     |
| `workOpen`        | boolean                                       | `true`                | chat aside shows the Work pane                            |
| `dense`           | boolean                                       | `false`               | compact density                                           |
| `palette`         | boolean                                       | `false`               | ⌘K palette open                                           |
| `blocked`         | boolean                                       | `true`                | a tool confirmation is pending                            |
| `resolution`      | `null \| "approved" \| "denied"`              | `null`                | outcome of the last confirmation (drives `ResolutionRow`) |
| `steerTarget`     | `null \| runId`                               | `null`                | composer is aimed at a running workflow                   |
| `composerMode`    | `"steer" \| "queue"`                          | `"steer"`             | steer vs. queue-follow-up                                 |
| `toast`           | `null \| string`                              | `null`                | transient toast text                                      |
| `workW`           | number                                        | `396`                 | aside width (300–600)                                     |
| `workListW`       | number                                        | `340`                 | Work list width (260–480)                                 |
| `libListW`        | number                                        | `326`                 | Library list width (260–480)                              |
| `panelArt`        | `null \| artifactId`                          | `null`                | aside shows the file panel for this artifact              |
| `panelTab`        | `"preview" \| "diff" \| "history"`            | `"preview"`           | file-panel tab                                            |
| `pickerOpen`      | boolean                                       | `false`               | file-panel artifact dropdown                              |
| `model`           | string                                        | `"claude-sonnet-5-5"` | chat model                                                |
| `modelPickerOpen` | boolean                                       | `false`               | composer model popover                                    |
| `sel`             | runId                                         | `"b41c8e02"`          | selected run in Work                                      |
| `openArt`         | artifactId                                    | `"findings"`          | selected artifact in Library                              |
| `artTab`          | `"preview" \| "diff" \| "history"`            | `"preview"`           | Library tab                                               |
| `pins`            | `Record<artifactId, boolean>`                 | `{findings:true}`     | pinned artifacts                                          |
| `libKind`         | string                                        | `"All"`               | Library kind filter                                       |
| `secId`           | string                                        | `"connection"`        | Settings section                                          |
| `runs`            | `Run[]`                                       | 6 seeded runs         | the run collection                                        |

_(Shipped: `view` also takes `"memory"`, and the Memory view adds `openMemoryId`, `memoryTab` (`"note" | "raw" | "diff" | "history"`), `memoryScope` (`"global" | "project"`) and `memoryStatus` (`"active" | "candidate" | "archived"`) — in-memory only, `stores/ui.ts`.)_

**Derived values** (recomputed every render):

- `activeCount` = runs where status ∈ {running, queued, paused} → drives the Work nav badge and the "N running" pill.
- `doneCount` = runs where status = done.
- `railRuns` = runs where status ∉ {done, cancelled}.
- `paneRuns` / `listRuns` = runs where status ≠ done.
- `doneRuns` = runs where status = done.
- `artCount` = total artifacts.
- `spend` = `"$0.0184"` (static in the mock; wire to real cost).
- `showAside` = `workOpen || panelArt !== null`.
- `workMode` = `panelArt === null`; `panelOn` = `panelArt !== null`. **These are mutually exclusive** — opening an artifact replaces the Work pane in the same aside.
- `workClosed` = `!workOpen && !panelArt` → the only condition that shows the header "N running" pill.
- `transcriptStyle` max-width = `dense ? 780 : 720`; `msgGap` margin-bottom = `dense ? 20 : 30`.

### 4.3 Run model

```ts
type RunStatus = "running" | "queued" | "paused" | "done" | "cancelled";
interface Run {
  id: string; // "b41c8e02" — 8-hex task id
  title: string; // full sentence, used in cards/detail
  short: string; // 2–3 words, used in the rail, toasts, composer placeholder
  status: RunStatus;
  meta: string; // "11m 04s · 5/8 steps · $0.41"
  started: string; // "14:22:41"
  stamp?: string; // "13:41" — completed-row timestamp
  note: string; // one-line human status
}
```

Derived: `isActive` = running|paused · `isLive` = status ∉ {done, cancelled} · `isTerminal` = status ∈ {done, cancelled} · `isBlocked` = this run is the one holding the pending confirmation.

### 4.4 Handlers — complete list

**Navigation**

| Handler                                          | Effect                                                                                                                                            |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `goChat` / `goWork` / `goLibrary` / `goSettings` | set `view`                                                                                                                                        |
| `r.focus` (rail item, work-list row)             | `view = "work"; sel = r.id`                                                                                                                       |
| `a.open` (library row, output row)               | `view = "library"; openArt = a.id; artTab = "preview"`                                                                                            |
| `f.openSide` (file row in a run card)            | `view = "chat"; panelArt = a.id; panelTab = "preview"; pickerOpen = false`                                                                        |
| `art.jumpRun` / `pArt.jumpRun`                   | `view = "work"; sel = <artifact's run>`                                                                                                           |
| `openInLibrary`                                  | `view = "library"; openArt = panelArt ?? "findings"; artTab = panelTab; panelArt = null; pickerOpen = false` — **carries the current tab across** |
| `goModelSettings`                                | `view = "settings"; secId = "models"; modelPickerOpen = false`                                                                                    |
| `r.allFiles`                                     | `view = "library"; libKind = "All"; openArt = <first file of run>`                                                                                |

**Aside**

| Handler                        | Effect                                                                                 |
| ------------------------------ | -------------------------------------------------------------------------------------- |
| `openWorkPane`                 | `workOpen = true; panelArt = null`                                                     |
| `closeWorkPane`                | `workOpen = false` (aside disappears if no `panelArt`)                                 |
| `backToWork` (`‹ Work`)        | `panelArt = null; workOpen = true; pickerOpen = false`                                 |
| `closePanel` (`›`)             | `panelArt = null; workOpen = false; pickerOpen = false` — collapses the aside entirely |
| `togglePicker` / `closePicker` | flip / clear `pickerOpen`                                                              |
| `p.pick`                       | `panelArt = p.id; panelTab = "preview"; pickerOpen = false`                            |
| `t.pick` (panel tab)           | `panelTab = label.toLowerCase()`                                                       |

**Confirmation**

| Handler         | Effect                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `approve`       | `resolve("approved")`                                                                            |
| `deny`          | `resolve("denied")`                                                                              |
| `approveAlways` | `resolve("approved")` **plus** toast `shell_execute added to the allowlist — it won't ask again` |

`resolve(kind)` does three things atomically:

1. `blocked = false`
2. `resolution = kind`
3. patches the blocked run: `note` becomes `"cargo tree returned · review_agent resuming"` (approved) or `"confirmation denied · review_agent skipped the step"` (denied); `meta` advances `11m 04s · 5/8 steps · $0.41` → `11m 41s · 6/8 steps · $0.43`.

Unblocking also flips every `block`-state lane bar from red to green and removes its hatched pending overlay, and changes the run-card note dot from red to green — a single state change with three visual consequences. Preserve that coupling.

_Shipped (rev 24):_ `approveAlways`'s toast is shown only once the daemon accepts the answer. An answer it refuses `404` — the prompt was answered elsewhere, timed out or was withdrawn — adds nothing to any allowlist, so no toast is shown and the card settles with §3.15's `Not waiting` row. An answer is sent once: a second ↵ or Esc while one is in flight does nothing.

**Run controls** (each also fires a toast)

| Handler         | Effect                                                                                                                                                                                 | Toast                                                                  |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `r.togglePause` | no-op if cancelled; otherwise `status = running` (if it wasn't running) else `paused`; note becomes `"resumed · picking up where it stopped"` / `"paused by you · resume to continue"` | `{short} started` (from queued) / `{short} resumed` / `{short} paused` |
| `r.cancel`      | `status = "cancelled"; note = "cancelled by you"`                                                                                                                                      | `{short} cancelled`                                                    |
| `r.rerun`       | `status = "queued"; note = "re-queued by you"`                                                                                                                                         | `{short} re-queued`                                                    |
| `r.steer`       | `view = "chat"; steerTarget = r.id; composerMode = "steer"`                                                                                                                            | —                                                                      |
| `r.queue`       | `view = "chat"; steerTarget = r.id; composerMode = "queue"`                                                                                                                            | —                                                                      |
| `r.jump`        | `view = "chat"; steerTarget = null`                                                                                                                                                    | —                                                                      |
| `clearSteer`    | `steerTarget = null`                                                                                                                                                                   | —                                                                      |

**Model**

| Handler                                  | Effect                                                                      |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| `toggleModelPicker` / `closeModelPicker` | flip / clear `modelPickerOpen`                                              |
| `m.pick`                                 | `model = m; modelPickerOpen = false`; toast `Chat model → {m} ({provider})` |
| `modelChip.pick` (Settings)              | `model = m`; same toast; picker stays closed                                |

**Pins**
`togglePin` (library header), `pArt.togglePin` (panel), `pinFindings` (chat card) all flip `pins[id]`. The library/panel versions toast `{name} pinned` / `{name} unpinned`; `pinFindings` (the chat artifact card) does **not** toast. Label is always `★ Pinned` / `☆ Pin`.

**Filters, tabs, sections**
`k.pick` → `libKind = k` · `t.pick` (library) → `artTab` · `s.pick` → `secId` · `toggleDense` → flip `dense` · `sectionAdd` → toast `{section.add} — hooked up to the daemon in the real build` (a stub; wire to real flows).

**Palette**
`openPalette` → `palette = true` · `closePalette(e)` → closes **only if the click target is the overlay itself** (`e.target === e.currentTarget`), so clicks inside the dialog do not dismiss · `c.run` → each command's own action (§3.33).

**Toast**
`toast(text)` clears any pending timer, sets the text, and schedules a clear at **2600 ms**. Only one toast at a time.

### 4.5 Keyboard

Bound on `window` via a `keydown` listener installed in `componentDidMount` and removed in `componentWillUnmount`.

| Key             | Condition                    | Effect                                                        |
| --------------- | ---------------------------- | ------------------------------------------------------------- |
| `⌘K` / `Ctrl+K` | always                       | `preventDefault()`; **toggles** the palette (open→close too)  |
| `Esc`           | palette open                 | close palette                                                 |
| `Esc`           | else if artifact picker open | close picker                                                  |
| `Esc`           | else if a file panel is open | `panelArt = null; workOpen = true` (returns to the Work pane) |
| `Esc`           | else if blocked              | `resolve("denied")`                                           |

_Shipped (N-GUI-3):_ no window binding answers Enter. Enter approves only from a focused Approve (the owner's ruling of 2026-11-21); the approval box takes the focus for each new head request (Astra's decision of 2026-12-01 under the owner's delegation; §3.16).

_Shipped (N-GUI-3b):_ one action per fresh press of `Esc` (Astra's decision of 2026-12-01 under the owner's delegation). A keydown with `repeat` set (a held key) or one that belongs to an input method (`isComposing`, or keyCode 229) runs no rung, so holding `Esc` takes one step. An `Esc` that a field or a dialog handles stops there and reaches no rung: in the conversation-title field it cancels the rename and the original title returns; the dialogs cancel. The deny rung is bound to the oldest pending request's id read at the keydown; if that request is no longer the oldest the chat view has drawn when the deny is dispatched, nothing is denied.

The Escape ladder is strictly ordered — implement it as an if/else-if chain, not four independent handlers.

Composer key affordances are **advertised** in the hint row (`⏎ send · ⇧⏎ newline · ⌘K commands`) but the Enter-to-send handler is not implemented in the mock. Implement:

- `Enter` without Shift in the textarea → send (and `preventDefault`)
- `Shift+Enter` → newline
- while blocked the textarea is unmounted, and no global Enter binding exists.

### 4.6 Pane resizing

`startDrag(key, min, max, dir, e)`:

1. `preventDefault()`; capture `startX = e.clientX`, `startW = state[key]`
2. set `document.body.style.userSelect = "none"` and `cursor = "col-resize"`
3. on `mousemove`: `w = clamp(min, max, startW + dir * (ev.clientX - startX))`
4. on `mouseup`: remove both window listeners, restore body styles, **persist** all three widths

Double-click on a resizer resets that pane to its default and persists.

**Persistence:** `localStorage["oa-pane-widths"] = JSON.stringify({workW, workListW, libListW})`, read in `componentDidMount` inside a `try/catch` with per-key fallbacks to the defaults. Reuse this exact key and shape so an existing user's layout survives the rework. _(Shipped: the key is unchanged and the payload gained a fourth member, `chatSessionsW` — §2.7. `parsePaneWidths` in `stores/pane-widths.ts` falls back **per key**, so an older three-key payload keeps the widths it carries.)_

### 4.7 Hover-state inventory (complete)

| Hover declaration                          | Count | Applies to                                             |
| ------------------------------------------ | ----- | ------------------------------------------------------ |
| `background:#E5DFD3`                       | 12    | Every secondary (`#EFEAE0`) button                     |
| `background:#EFEAE0`                       | 9     | Every ghost button, Deny, banner outline buttons       |
| `color:#1E1D1B`                            | 7     | Bare links, glyph buttons, "Always allow", "Library ↗" |
| `background:#37352F`                       | 4     | Every primary dark button                              |
| `border-color:#B9B3A6`                     | 3     | Model button, panel picker button, model chips         |
| resizer gradient                           | 3     | The three resizers                                     |
| `background:#F7E7DE`                       | 2     | Danger ghost (Cancel)                                  |
| `background:#EAE5DA`                       | 1 + 1 | Density toggle; "Full view" (+ `color:#1E1D1B`)        |
| `background:#FFFDF9; border-color:#D5CFC3` | 1     | Run-card file rows                                     |
| `background:#FAF7F1`                       | 1     | Output rows                                            |
| `background:#F5F1E8`                       | 1     | Model-picker rows                                      |
| `background:#F1ECE2`                       | 1     | Palette rows                                           |
| `background:#E5E1D8`                       | 1     | `‹ Work` button                                        |
| `background:#D2CCC0`                       | 1     | ⌘K command button                                      |
| `opacity:.65`                              | 1     | Rail run items                                         |

**No `:active` (pressed) states are declared anywhere.** A subtle press treatment (e.g. one step darker than hover) is an acceptable addition; nav items, run-list rows, library rows and work-list rows rely purely on the selected/unselected border+background swap.

---

## 5. Screens and views

Four top-level views, switched from the nav rail. Three overlays cut across all of them. _(Shipped: five — **Memory**, §5.7, sits after Library and before Settings, on `⌘4`.)_

### 5.1 Chat (`view === "chat"`) — the default

Left: the transcript column. Right (optional): the aside, in one of two modes.

**Transcript content, in the order the design shows it:**

1. `RunReportCard` — a completed background workflow reported into the lane, with its artifact chips.
2. `UserMessage`.
3. `AssistantMessage` with prose + an inline `ArtifactCard`.
4. `UserMessage` **steer variant** (routed to a running workflow, carrying the `steer → connector audit` pill).
5. `ToolConfirmationBanner` — rendered when `blocked`.
6. `ResolutionRow` — rendered when `resolution !== null` (i.e. after the banner is answered; the two are never both visible since resolving clears `blocked`).

**Composer** below, in blocked or normal state.

**Aside, mode (a) Work pane:** header with counts + Full view + collapse; a scrolling list of `RunCard`s for every non-done run, each with lanes, note, files and an action bar. _Shipped:_ the conversation's **Working state** card sits above it (§2.2).

**Aside, mode (b) File panel:** back-to-work + artifact switcher + Preview/Diff/History tabs + Library link; the compact artifact renderers.

**Empty/edge states not drawn in the design but implied and required:**

- Empty transcript (new lane) — no design exists; the composer placeholder is the only affordance **unless `GET /v1/status`'s `llm.effective_default_model` is `null`**, in which case a first-run card is drawn above it (D-G; `views/chat/FirstRunCard.tsx`). `undefined` (status in flight, or a daemon with no `llm` block) draws nothing: the three states are distinguished with `=== null`, never with a falsy test, or every cold start flashes the card.
- Aside fully collapsed — the chat header grows a `RunningNowPill`; that is the design's own re-entry path.
- A new conversation carrying the previous one — the muted _Continuing from_ line tops the transcript while the latest turn carries it (§2.2).
- Zero running runs — the rail's "Running now" section and the Work nav badge have no zero-state in the design; hide the badge when `activeCount === 0` and keep the section header with an empty list.

### 5.2 Work (`view === "work"`)

Two columns: run list + run detail.

- **List**: active/queued/paused runs as `WorkListRow`s, then a `Completed today` divider and compact `CompletedRow`s.
- **Detail**: title + meta row; live action group or terminal banner; then three `SectionCard`s — **Timeline** (wide `LaneBar`s with a 3-tick axis), **Output** (artifact rows), **Event log** (up to 6 `LogTag` rows for this run).
- Both the Timeline and Output cards have explicit empty states:
  - Timeline: "No steps have run yet. The timeline fills in once a writing_agent slot frees up."
  - Output: "Nothing produced yet. Files land here and in the Library as the run works."
  - Event log: "No events for this run yet."
- _Shipped (rev 30):_ the **Output** card lists the run's by-products; the files it wrote into its project follow in a fourth card, **Written in the project** (§3.27), drawn only when there are some; its event log names such a write `{name} · in the project`.

### 5.3 Library (`view === "library"`)

Two columns: filtered artifact list + artifact detail.

- **List**: header count, kind filter chips, `LibraryRow`s.
- **Detail**: pinned head (32px badge, name, meta with run link, Pin/Export/Open/Reveal in Finder, tab strip) over a scrolling body with the full-size renderer for Preview, plus Diff and History tabs. _Shipped (rev 30):_ the list shows by-products by default and the files agents wrote into a project behind the `Results in the project` chip (§3.29); a result file's detail has the Preview tab alone (§3.31).
- Seven artifact kinds are all designed: `md`, `code`, `plan`, `term`, `table`, `image`, `html`.

### 5.4 Settings (`view === "settings"`)

Left section nav (220px) + a 660px-max body. Eight sections, each with a label, a blurb, and one of three body shapes _(shipped: nine — **Persona** is last, §5.4b)_:

| Section                                    | Count | Body shape                                                                                                                                                                                                                                        | Add action                                   |
| ------------------------------------------ | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Connection**                             | —     | Two `StatusCard`s (daemon status grid; today's spend/runs/tokens + progress bar) — plus `Stop daemon…` / `Start daemon` (§3.32), the Project card and the Projects list with `Re-point…` / `Delete data…` (the entries beside `StopDaemonDialog`) | —                                            |
| **Models & keys**                          | 3     | `ListCard` with model chips per provider                                                                                                                                                                                                          | `Add key` _(design: `Add provider` — §5.4a)_ |
| **Connectors**                             | 4     | `ListCard`                                                                                                                                                                                                                                        | `Connect service`                            |
| **Tools**                                  | 6     | `ListCard` (+ a `Skill health` sub-card)                                                                                                                                                                                                          | —                                            |
| **Extensions**                             | 2     | `ListCard`                                                                                                                                                                                                                                        | `Add extension`                              |
| **Agents**                                 | 6     | `ListCard`                                                                                                                                                                                                                                        | —                                            |
| **Conversations**                          | 9     | `ListCard`                                                                                                                                                                                                                                        | —                                            |
| **Event log**                              | —     | `ListCard` of mono log rows, newest first                                                                                                                                                                                                         | —                                            |
| **Persona** _(shipped; not in the design)_ | —     | the `USER.md` editor (§5.4b)                                                                                                                                                                                                                      | —                                            |

Blurbs (verbatim from the design — reuse them):

- Connection: "Daemon status, endpoint and today's spend against the cap." _(one correction: there is no daily budget and none is coming — **N4** — so today's figure has no cap to be "against"; the two caps the daemon enforces on a turn or a workflow are per workflow and per agent turn, which is what the panel's own note prints (three background jobs carry small daily ceilings of their own — `[orchestrator.costs] *_max_daily_cost_usd` — which the panel does not show). Shipped copy: "Daemon status, endpoint and today's spend; caps are per workflow and per agent turn.")_
- Models & keys: "Providers the router can reach, in priority order. Pick a model to make it the chat default."
- Connectors: "External services the agents may read and write."
- Tools: "Capabilities the agents can invoke, and whether each asks first." _(the design calls this section "Skills"; its rows are **tools** — ADR-030 §9.1, and `GET /v1/tools` is what serves them)_
- Extensions: "Loaded WASM plugins and what each contributes." _(two corrections: the real system uses out-of-process JSON-RPC plugins, not WASM; and the section covers **MCP servers and plugins together**, because both carry the same one-bit ENABLE toggle — ADR-030 §1, §9.2. Shipped copy: "MCP servers and out-of-process plugins the daemon speaks JSON-RPC to, and what each contributes.")_
- Agents: "Templates the orchestrator spawns from." _(Shipped, rev 33: a template a file in `config/agents` switches off — `disabled: true`, the row's `state: "disabled"` — keeps its row: the name tags gain a neutral `Tag` `Switched off` after `singleton`, the description reads `Switched off by <path>` (the row's `path`), and the `Toggle` is drawn off and stays disabled, since the switch is the person's file and no route writes it — GAP-20. Shipped, rev 34 (`tasks/subagent-brief-design.md` §2.7 R-4): every row carries one source `Tag` after `singleton`, in the slot `Switched off` took — `Built in` (`source: "bundled"`), `Yours` (`"file"`), `Yours · replaces built-in` (`"file"` with `overrides_bundled`), `Plugin · <id>` (`"plugin"`, the row's `plugin`), `Withheld` in the warn tone (`state: "withheld"`, a file holding the id that does not parse or, edited while the daemon runs, names a capability the daemon does not know — the error line under it says which — the description `Withheld by <path>`) or `Switched off`, which with `Withheld` stands for the source, since nothing of the id runs; a row from a daemon older than `source` gets none. A `Tag`, not a model chip: it is a fact about the row, not a choice; so it is drawn in the `Tag`'s capitals (`BUILT IN`, `PLUGIN · NOTION`) while its text stays as written. Paths, warnings and plugin ids are drawn as the daemon sends them, as the row's name and description are: this is not an approval surface. Under the description, one `text-sm` line per `warnings` entry in `amber-ink` (the withheld file's error, W-1's confirmation-list warning) and one per `not_used` entry in `faint`, in words — "An earlier build's unedited copy, `<path>`, is not used", "An unedited copy of the built-in template, `<path>`, is not used" (this build's own version), "The built-in template is not used", and the same for a second file of the id, a file that does not parse, a plugin's template refused the id and a copy the Installation Manual's step 7 or 8 left.)_
- Conversations: "Stored lanes. Memory compaction runs weekly." _(two corrections: the rows are **conversations**, not lanes — one lane holds many, and `GET /v1/sessions` is what serves them; and nothing in the daemon runs a weekly memory compaction. Shipped copy: "Stored conversations across every lane." Memory itself is not a Settings concern: it has its own view, §5.7, and nothing compacts or ages it — a note leaves only by a forget.)_
- Event log: "Everything the daemon emitted, newest first."
- Persona _(no design copy)_: "Your USER.md — the standing instructions about you that every conversation carries. Things Alpaca learns go to Memory, not here." — the one thing the section must not get wrong since the memory redesign: the background learner no longer writes this file.

_Shipped (hidden characters on the Extensions consent row, rev 12):_ a row awaiting consent (`unapproved`: never seen, capabilities grew, denied) is an approval — `Approve` records consent for the plugin's own strings (rev 43; it read "grants") — so its id, what it asks for and its version (the `meta`) are escaped by `lib/hidden-chars` in the one-line form and drawn as §3.14's `EscapedText` spans, and one line in §3.14's words sits under what it asks for (`color:#8C2F1E`), counting all three. The id wraps at the row's edge instead of its ellipsis (`ListRow`'s `wrapName`), and the version wraps within `max-width:12rem` (`wrapMeta`) instead of widening the row past `Approve` and `Deny`. Every other row — a failed row's quoted detail among it — is drawn as before. A denied row names what it asks for too — "You denied this plugin. Asks for: … — starts on approval" — because a denied plugin stays denied whatever its manifest declares since, and `Approve` grants what it declares now (rev 13). Under it all one line of the app's own, drawn plain, never escaped or counted, says what approving grants (rev 43): "Approving lets this plugin's program run as you, with the daemon's environment (less OPENALPACA_MASTER_KEY) and all the file and network access your account has; the capabilities it asks for name what it contributes to agents, not what it can do (Daemon Manual, Extensions)." — the strings above are what consent is recorded for, not a limit on the program. No new token or variant.

### 5.4a First-run setup (D-F, D-G)

No design exists for this; it is built from the daemon's own copy and the shapes already on screen, and it is **not** a wizard, a modal or a persisted flow.

**"Setup completed" is derived (D-G).** It is `GET /v1/status` → `llm.effective_default_model !== null`, read by `views/chat/first-run.ts` (`firstRunState`) and nowhere else. No flag, no `localStorage` key, no config key, no status field, no migration. Three states, told apart with `=== undefined` / `=== null` — never with a falsy test:

| `effective_default_model` | Meaning                                                              | Empty transcript renders           |
| ------------------------- | -------------------------------------------------------------------- | ---------------------------------- |
| `undefined`               | the status has not answered yet, or the daemon serves no `llm` block | **nothing** — no card, no skeleton |
| `null`                    | the daemon's own answer: it can route no model                       | the first-run card                 |
| a string                  | a model will answer                                                  | nothing                            |

`GET /v1/status` has no `initialData`, so until the daemon's first answer arrives — on every cold start, and for as long as a booting daemon takes — the value is `undefined`; reading that as "no model" would flash the card at every cold start of a configured install. (A first boot no longer downloads an embedding model — the memory redesign removed it — but the window is still there.) The card (`views/chat/FirstRunCard.tsx`) is drawn only while the transcript is empty, above the error lines, in the Models banner's amber treatment, `role="status"`: a fixed title, the daemon's reading of its `llm` block (`effectiveModelNote(llm, "elsewhere")`, `lib/model-availability.ts` — the same four branches the Models banner reads, with the call to action naming the screen), a line saying a local model needs no key, and one `Open Models & keys` button. It never blocks the composer.

**Inline, never modal.** `effective_default_model` is a liveness fact, re-read on every 30 s poll: quit Ollama or let a cloud key lapse and it goes `null` again. A modal derived from it would re-fire in the middle of someone's work over a condition that often heals by itself; a card in an empty transcript that vanishes on the next poll costs nothing when it is wrong. Three writes can make a model routable and each invalidates `qk.statusAll()` so the card goes without waiting for the poll: the provider enable, `Refresh models`, and — new with this section — a key save (and, as its mirror, a key removal).

**The key form (D-F).** `Add key` in the Models & keys card header (the design's `Add provider`: there is no provider to add — the three are compiled in and `GET /v1/settings/llm` enumerates all of them) and on each provider row opens `views/settings/AddKeyForm.tsx`, a port of `openalpaca llm keys add`:

| CLI (`keys_add`)                                     | GUI                                                                                                                                                                                                                         |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| provider `Select`                                    | `role="radiogroup"` of buttons, one per key of `GET /v1/settings/llm`'s `providers` — never a hardcoded three                                                                                                               |
| hidden `API key secret`                              | `<input type="password" aria-label="API key">` — never logged, toasted or put in a query key                                                                                                                                |
| automatic validate                                   | an explicit `Check key` button — advisory, cleared when the key changes, never gates a save (`POST …/validate` answers `504 KEY_VALIDATION_TIMEOUT` for every failure; the reason is `format_error`, there is no `message`) |
| priority `primary` / `fallback`                      | `<select aria-label="Priority">`, default `primary`                                                                                                                                                                         |
| source (display labels)                              | `<select aria-label="Source">` sending the snake_case `KeySourceValue`s                                                                                                                                                     |
| notes, optional                                      | `<input aria-label="Notes (optional)">`, sent only when non-empty                                                                                                                                                           |
| body `{provider, key: {id: "<provider>_<unix>", …}}` | the same, via `useUpsertKey` — **`id`, never `key_id`**, which serde drops                                                                                                                                                  |

**A switched-off provider is refused before any typing.** A key saved there is accepted (`200`), written to `llm.toml` and ignored — the router drops a disabled provider's models from its catalogue and only the enable restores them. The form therefore shows the refusal the moment such a provider is selected — the consequence, the mechanism, the instruction — with a `Turn <provider> on` button that is the section's own provider-toggle mutation. It is not an auto-enable and not save-then-offer: nothing flips the bit as a side effect of opening, typing or saving. `Save key` is guarded twice — disabled in the DOM, and re-planned in the handler (`keySavePlan`, `views/settings/key-copy.ts`) — because the invariant is "no `PUT /v1/settings/llm` for a disabled provider". "Enabled" there is the daemon's word, not the settings cache's: the provider toggle writes the cache optimistically, so while any switch is in flight the plan answers `wait-switch` — one muted line, `Save key` off — and a switch that then fails cannot leave a key behind on a provider that stayed off.

**A provider that needs no key** (`requires_key: false` — Ollama) gets no key field, no check, no priority/source/notes and no save: the page says turning it on is the whole setup, with the switch if it is off. While such a provider is off the window **cannot** tell whether it is reachable — the daemon never asks a disabled provider, `POST /v1/models/refresh` asks loaded ones only — so nothing claims either; the enable's own `200` (`discovered_models` / `discovery_error`) is the first answer, and its toast names an unreachable one as `… could not be reached (<reason>) — start it and press Refresh models`.

**Stored keys.** Each provider row lists its keys under its description — `masked_secret` as the daemon masked it (never unmasked, copied or logged), priority, source and the `status` `GET /v1/settings/llm` carries (`unknown` reads `health unknown`, not a guessed health; no second health request). `KeyInfo.source` is read as a plain string: the CLI stores display labels there, so an unknown value renders verbatim (`views/settings/key-rows.ts`). A non-primary key offers `Make primary` (`PUT …/keys/priority`, body `key_id` — unlike the upsert's `id`); `Remove` arms on the first click and deletes on the second (`DELETE …/keys/{provider}/{key_id}`), and any blur disarms it.

### 5.4b Persona — the `USER.md` editor (MD-3, MD-9)

No design exists; built from the key form's pieces (§5.4a) and the Memory view's conflict treatment. `USER.md` is the owner's standing instructions about themselves and rides in every prompt; since the memory redesign the background learner writes memory notes instead, so this section and `openalpaca persona edit user` are how the file changes (`views/settings/PersonaSection.tsx`, over `GET|PUT /v1/persona/user`).

Top to bottom, in the section body:

- One paragraph, `text-base leading 1.6` secondary: brief it the way you would brief someone who works with you, and _"Facts Alpaca picks up along the way are notes in Memory, where you can confirm or undo each one"_ — `Memory` an inline link to the view.
- **Conflict banner**, only while the draft's base is not the file's current version (a `409`, or a newer `ETag` seen by the query): the amber treatment (`rounded-2xl`, amber line/surface/ink, `role="alert"`) with _"USER.md changed since you opened it. Reload to see the current version — your text is kept."_ and an `outlineRaised` `Reload`.
- **Current version**, only after `Reload` over a conflict: a sunken mono block headed `CURRENT VERSION`, above the draft, so the owner merges by eye.
- The **textarea**: 20 rows, mono `text-sm leading 1.6`, `rounded-2xl`, raised, `aria-label="USER.md"`, no spellcheck.
- An error line in red ink when a save failed for any other reason.
- `Save` (`primarySm`; on only when the draft differs from what was loaded, no conflict is showing and no save is in flight) and `Revert` (`ghostSm`; drops the draft).

The save sends the version the draft was opened from as `If-Match` and is never retried behind the owner's back with a newer one.

### 5.5 Overlays

- **Command palette** — over any view.
- **Toast** — over any view, bottom-right.
- **Popovers** — model picker (chat only), artifact picker (file panel only).
- **Stop daemon confirmation** — Settings → Connection only; the palette's veil (§3.32 `StopDaemonDialog`).
- **Re-point and Delete data confirmations** — Settings → Connection → Projects only; the same veil (`RepointProjectDialog`, `DeleteProjectDataDialog`, beside `StopDaemonDialog`).

### 5.6 Things shown only as a hint (no full design exists)

| Hint                                                  | Where                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `⌘N`, `⌘⇧S`, `⌘2`, `⌘3`, `⌘⇧D`, `⌘,` shortcuts        | Palette rows only — **not bound** _(Shipped: all bound for real by `components/overlays/useCommandShortcuts.ts`, plus `⌘1` and `⌘4` — the Memory view, whose `Go` row is `Memory — notes`; `↵` is no window binding: the palette list's Enter runs its highlighted row — §4.5.)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `Export` / `Reveal`                                   | Library header buttons with no handler _(Shipped: both wired. `Export` saves the content blob through an `<a download>`; `Reveal`, which calls `POST /v1/files/{id}/open`, is labelled `Open`, and `Reveal in Finder` is the daemon's `POST /v1/files/{id}/reveal` (rev 25, §3.31; rev 41).)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Reconnect` / `Copy log path`                         | Settings connection buttons with no handler _(Shipped: both wired, and joined by `Stop daemon…` — the §3.32 confirmation, then `POST /v1/command` and the shell's `await_daemon_stopped` — and `Start daemon`, which replaces `Reconnect` while stopped — a re-bootstrap plus a socket reopen, and `GET /v1/status.log_path`, inert with the reason when it is `null`, which since T30 means only a daemon started by hand. Beside them, `Show daemon log` (ghost xs) opens the last 200 lines of `daemon.log` read by the shell, and an unreachable daemon's reason — for a failed start, the end of what it wrote to its log — is drawn under the cells as a mono block with its own scroll, never a toast.)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `Add provider` / `Connect service` / `Install plugin` | Only toast a placeholder _(Shipped: `Install plugin` became `Add extension` and is real — plugin or MCP server, with a dry run. `Add provider` became **`Add key`** and is real — the key form (§5.4a), wired to `PUT /v1/settings/llm` and `POST /v1/settings/llm/validate`, refusing a disabled provider per D-F; there is no "add a provider" verb because the three providers are compiled in and `GET /v1/settings/llm` enumerates all of them. `Connect service` still toasts: no route adds a connector, GAP-17.)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Manage providers & keys ↗`                           | Navigates, but the target section has no key-entry UI _(Shipped: the target section edits keys now — add, remove and re-prioritise, §5.4a.)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `+ N more in Library ↗`                               | Navigates to Library; no "filtered by run" view exists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `now →` label on the parallel-work header             | Purely a directional hint                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Settings toggles                                      | Rendered from data; **no toggle handler exists** — they are display-only in the mock _(Shipped: real for providers, connectors and extensions; the per-template toggle is not served — GAP-20 — and is drawn off for a template a file switches off, rev 33.)_                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Search                                                | **There is no search input anywhere** except the palette's; the palette is the search                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Attachments / file upload in the composer             | **Built (U5) to this row's own prescription:** a ghost xs `Attach` button left of the model button, opening a hidden `<input type="file" multiple>` — no paperclip, and still no drop zone (a drop on the composer is accepted silently; the chips are the feedback). Picking, pasting an image, or dropping uploads at once through `POST /v1/files/upload`; each file becomes a chip above the textarea carrying name · size · `uploading…` / `✓` / the daemon's own refusal, with `✗` to remove. Ten per turn — the daemon's `TOO_MANY_ATTACHMENTS` cap, refused in the UI with its sentence — `Send` is off while any upload is in flight, and a send takes its ready chips out of the box at the press (N-GUI-2): a refusal, or a send that never left the window, puts them back only into a box unchanged since, else lists them by name under the send's line; a failed chip goes when the daemon accepts the turn — and the chips clear **when the conversation changes under them** (F6: they belonged to the conversation they were attached in, and a file picked in one used to ride the next one's first message; an upload still in flight then lands as a no-op). The composer's draft _text_ is window-level and is not cleared on a switch; per-conversation drafts would be a decision, not a fix. It lives above the view (`views/chat/draft-store.ts`, N-GUI-2), so leaving Chat for another view and coming back keeps it; memory only, a reload clears it. A chat send that did not plainly succeed keeps a line where it was sent from (`SendOutcomeEntries.tsx`, `send-outcome.ts`): the daemon's refusal, `Accepted, but the reply connection failed`, or `Send status unknown.` with the text and file names read-only; a refused text the box could not take back reads `You have an unsent draft.` with `View draft`, `Discard this draft` and `Confirm discard` (Astra's words). `done.attachments_skipped` (U3) prints a muted `Not sent to the model` note under the answer, in §3.15's shape. |
| Notifications / errors                                | No error banner or connection-lost state is designed. Extrapolate from `#F7E7DE` / `#E9D3C6` / `#8C2F1E`. _(Shipped: a **stopped** daemon is a state, not an error — the rail chip and the Connection dot take the muted token and read `stopped` / `stopped elsewhere`, the composer's Send closes with "The daemon is stopped — start it to send a message.", nothing polls and no toast repeats; a daemon that went away unasked keeps `disconnected`, red, and its reconnect ladder.)_ _Shipped (N-GUI-1): while the window first reads which store the daemon serves, Send and Enter wait and typing is free; a read that fails draws one line, "Could not read which store the daemon serves: {message}. Its saved project and pins were not loaded.", Send then follows its usual conditions with no project, and the saved project and pins come back when the daemon answers. A project chosen or cleared in that moment wins; a chat started in it keeps its project, and the saved one applies from the next New chat._                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

### 5.7 Memory (`view === "memory"`) — _shipped; not in the design_

The fifth top-level view (owner decisions G30 and MD-9): what OpenAlpaca remembers, as notes the owner can read, correct and forget (`views/memory/`). Layout in §2.4a.

**Placement.** A `NavItem` after Library and before Settings, label `Memory`, a document-with-lines icon in the same 24-unit stroke set as the other four (`MemoryIcon`, `lib/icons.tsx`), **no count** (like Library: a `0` would be a claim), `⌘4`, and a `Go` row in the palette (`Memory — notes`). `openMemory(id)` — the transcript's used-notes list uses it — switches to the view with that note open on its Note tab; Settings → Persona's `Memory` link opens the view as it was left.

**List column.**

- `PaneHeader` "Memory"; meta `1 note` / `N notes` (`N+ notes` while more pages exist) or `N found` while searching; `Add note` (`primarySm`).
- Filter block: a `role="group"` of two `chipVariant` buttons, **Global** / **This project** — the latter disabled with the reason as its title when the window's project resolves to no root (`GET /v1/status.project_root`; the reason names a git repository or a folder chosen with `Use`, never `.openalpaca`), and a faint mono line under it when This project was chosen but is not available, so Global is never swapped in silently; a search input (`Search notes…`); and, while nothing is searched, three `KindFilterChip`s — `Active`, `Candidates`, `Archived`.
- Body: while nothing is searched and the chip is `Active`, a **Suggestions** card first, then a **Recently learned** card, then the notes.
  - **Suggestions** (Learning v2, design 09 §3.5; hidden when nothing is waiting): `rounded-xl` in the amber treatment the candidate explanation uses, an `Eyebrow`, one row per pending suggestion (`GET /v1/memories/suggestions`, narrowed to the scope on screen) — the question _"Replace “X” (saved by you) with “B”?"_ as a link that opens the suggestion, then **both texts** in a small two-column list (`Yours` X's excerpt — `Current` when X is a note learning wrote rather than one the owner saved, edited by hand or imported — `New` B's text, then one row per metadata field it changes — `Key`, `Aliases`, `Tags`, `Valid from`, `Valid until`, each "X's values → B's", `none` for none, every value escaped as a title is (rev 18, from `changes`) — and `Why` the reason when the note gives one, never for Alpaca's own suggestion, whose text may copy X's) because a suggestion can merely restate the note it names, or change only its metadata, a mono line _"From what you said on <date>"_ (_"Suggested by Alpaca on <date>"_ for one Alpaca's memory tools saved in chat — owner decision LQ11, told by origin `extracted_user` with no `observed_at` — or _"Inferred from the conversation on <date>"_; for a suggestion whose own text changed after learning wrote it, who wrote it now — _"Edited by you · suggested on <date>"_, _"Edited outside OpenAlpaca · suggested on <date>"_, _"Imported · suggested on <date>"_ — and _"· N older suggestions for this note"_ when there are), and two buttons: **Replace** (`primarySm`) confirms with the suggestion's revision as `If-Match` and the replaced note's as `target_revision`, toast _"Replaced — “X” is kept as history"_; **Keep mine** (`ghostSm`) is the undo route — a withdrawal that forgets nothing else the owner said — toast _"Kept your note"_. X's origin reads `saved by you`, `edited by hand`, `imported` or `learned`.
  - **Recently learned**: `rounded-xl`, muted surface, an `Eyebrow`, each row the title as a link and a mono subline _"Learned from what you said · Undo"_ — _"Learned from what you said · replaced “A” · Undo"_ for a learned note that replaced an older one (its title read through the note's own query key) — `Undo` a blue text button, one click; after a replacement's undo the toast reads _"Undone — “A” is back"_, otherwise _"Undone — “<title>” is not remembered any more"_.
  - Then the notes as `LibraryRow`-shaped rows (§3.30) — title, a mono `kind · who wrote it · when` subline, tags for a derived status and `conflict`; a search hit adds its excerpt. `Load more` at the foot.

**Detail column.** The Library detail's pinned head (§3.31's shape): the title (`text-2xl`, 600), a mono meta row — kind, scope, who wrote it, relative time, and `Tag`s for a non-active status, `conflict` (warn tone) and a non-verified freshness — and on the right `Confirm` (`primarySm`, candidates only — **`Replace`** for a suggestion, sending the replaced note's revision as read here as `target_revision`, disabled until that note has been read, and beside it **`Keep mine`** (`ghostSm`), the card's undo route and toast, closing the detail — the card lists only a suggestion whose note is still active, so one whose note was retired another way, whose Replace is refused, is dismissed here), `Archive` (`ghostSm`, active only) and `Forget` (`ghostSm`, arming to `dangerGhost` "Confirm forget" on the first click; blur disarms). Then a `Tab` strip (library size, §3.36): **Note** (the Markdown through the transcript's own `MessageBody` — elements, never HTML, because a note is a file anyone can edit — then _Where this came from_: cited runs and messages, the notes it replaces or is replaced by, the file, freshness), **Raw** (the body in a mono block with `Edit`; the editor is a title input and a 16-row mono textarea with `Save`/`Cancel`), **Diff** (the Library's `DiffView` against a kept revision; the newest older one by default) and **History** (the last five service-written revisions in `VersionRow`s, each older one with `Compare`).

_Shipped (hidden characters where the owner decides, rev 12):_ the Suggestions card, a Recently learned row and a candidate's detail show text learning, the model or a file wrote, so they escape it through `lib/hidden-chars` as §3.14 does. On the card, both titles and the reason take the one-line form and both texts the arguments' form, all drawn as `EscapedText` spans. On a row, its title and the replaced note's title are drawn as spans. In the detail, the title in the pinned head is a span; the Note tab's text and its "would replace “…”" copy use the plain-text form (`MessageBody` takes a string). One count line in §3.14's words (`color:#8C2F1E`) sits under the texts: the card counts both titles, both texts and the reason; a row its title and the replaced title; a candidate its title, the replaced title, its text and the aliases, tags and fact key Confirm adopts with it, which the Note tab draws in one line under the text (`Aliases … · Tags … · Fact key …`, `color:#4A4842`, the labels `#6E6A61`, each value an `EscapedText`; rev 14). Whatever holds an escape wraps anywhere rather than being cut or scrolling out of sight: the card's row, a row's title (in place of its ellipsis) and its subline, the detail's title, and the candidate's text through `MessageBody`'s `wrapAnywhere` — every block `overflow-wrap:anywhere`, a code block `white-space:pre-wrap`, and a table drawn as its rows, one wrapping line each with its cells joined by `·` (the header row semibold), every cell of a row wider than its header kept (rev 13) — no `<table>`, whose columns never shrink below their padding, so past about 26 of them its far cells scrolled sideways out of sight (rev 14). A candidate made only of characters the escape shows is drawn as its escapes, not as "This note has no text." (rev 14). The card ends a text the daemon served cut — the replaced note's past its first 600 bytes, the suggestion's past 4 KiB — with `... (N more characters not shown)` in `color:#8A8578`, the chat connectors' words for a cut prompt (rev 14). A note already in force — in the list, the Raw tab, Diff and History — is drawn as written. No new token or variant; `MessageBody` gains the one prop.

**Copy.** Three sentences are the design's own (memory redesign design §7) and are pinned by tests:

| Where                                                                        | Copy                                                                                                                                                        |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Empty list, Global, Active                                                   | "Nothing remembered yet. Ask Alpaca to remember something, or add a note."                                                                                  |
| An edit whose note moved (a `409`, or a newer revision seen before the save) | "This note changed since you opened it. Reload to see the current version — your text is kept." — over the kept draft, in the amber treatment with `Reload` |
| A recently-learned row                                                       | "Learned from what you said · Undo"                                                                                                                         |

The rest are this build's: the project-scope empty state ("Nothing remembered for this project yet."), the candidate empty state and explanation, which follows the candidate's origin ("Inferred from the conversation, not said by you. It is not used in answers until you confirm it."; for a suggestion from the owner's own words "From what you said — would replace “X”. It is not used in answers until you confirm it.", for one Alpaca saved in chat "Suggested by Alpaca — would replace “X”. It is not used in answers until you confirm it." (LQ11), and "Inferred from the conversation, not said by you — would replace “X”. …" for an inferred one), the Suggestions and recently-learned copy above, "Nothing archived.", a confirm/archive/forget against a moved note ("This note changed since you opened it — look at the current version and try again."), the History footnote ("OpenAlpaca keeps the last five versions it wrote. An edit made outside the app is not kept here."), the origin labels (`Saved by you`, `Learned from what you said`, `Inferred from the conversation`, `Imported`, `Edited outside OpenAlpaca`, an unknown word printed as the daemon spelled it) — one per origin: an `extracted_user` note reads `Learned from what you said` whether learning or Alpaca's memory tools wrote it, as `memory_store` records it, because a list item carries no `observed_at` to tell them apart; a suggestion's own copy above says who suggested it — and after a forget the daemon's own `retained.note` under "“<title>” is forgotten." A note longer than 32 KiB has `Edit` disabled with "Longer than 32 KiB — edit the file itself."

**Notes used in this answer.** Under an assistant answer whose `done` frame carried `memory_used` — the live row, then the stored row that replaces it when history catches up, which keeps the frame's `memory_used` (and `attachments_skipped`) while the view keeps the conversation (`AnsweredTurn` in `views/chat/transcript-model.ts`) — a muted card in `SkippedAttachmentsNote`'s shape (§3.15): an eyebrow `NOTES USED IN THIS ANSWER` and one row per note — its title (read through the same query key the view uses, an 8-character id when the note is gone) as a link that opens it here, then `— recalled`, `— pinned`, `— listed` (reason `index`: a note index-first recall named to the model in one line without its text, design 09 §13.2) or `— looked up`. **Live only**, like `attachments_skipped`: nothing persists `memory_used`, so a switch of conversation, a trip to another view or a reload drops it (`components/chat/MemoryUsedNote.tsx`, `views/chat/TranscriptMemoryUsed.tsx`).

**Not built.** `GET /v1/memories/recently-used` has no reader in this build: the _notes used_ card comes from the live `done.memory_used` frame only, so a reload loses it (memory redesign design §7c R8; the route stays for a later follow-up).

**Freshness.** Nothing here polls. A `memory_changed` WebSocket frame invalidates every `["memory"]` query — list, search, suggestions, recently learned, a note, its history — whichever surface made the change (§7).

---

## 6. Assets

| Asset                                       | Referenced by the design?         | Action                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `static/fonts/JetBrainsMono-Variable.woff2` | **No**                            | Not used. **Deleted** with the SvelteKit app — `static/fonts/` no longer exists (`static/` holds `favicon.png`, `tauri.svg`, `vite.svg`).                                                                                                                                                                                                                                                                                                                                                                                                |
| `static/fonts/SpaceGrotesk-Variable.woff2`  | **No**                            | Same.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| IBM Plex Sans / IBM Plex Mono               | **Yes** — the only fonts          | Self-host (`@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`, weights 400/500/600).                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Raster images (`.png`, `.jpg`)              | **No**                            | The only `.png` occurrences are the literal string `screenshot-settings-drawer.png` used as sample artifact copy. No `<img>`, no `url(...)`, no `data:` URI, no `background-image` anywhere in the file.                                                                                                                                                                                                                                                                                                                                 |
| Icons                                       | Inline SVG only                   | Four icons total, all `viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"`, sized 15×15 (nav) / 14×14 (settings). Paths: chat bubble `M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z`; work = three rects (`x=3 y=4 w=18 h=4 rx=1`, `x=3 y=11 w=12 h=4 rx=1`, `x=3 y=18 w=15 h=3 rx=1`); library `M4 4h5l2 3h9v13H4z`; settings = `circle cx=12 cy=12 r=3` + `M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2`. Ship these four inline; do not pull in an icon library for them. |
| Glyphs used as icons                        | `✓ ✗ ★ ☆ ‹ › ▴ ▾ ↗ ↵ ⏎ ⇧ ⌘ · — →` | Plain text characters. They render in IBM Plex; keep them as text, not SVG.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

There are **no uploaded or pasted images in this export.**

---

## 7. Backend wiring — what the design maps onto

Preserve the existing connection plumbing conceptually. _(Shipped: the SvelteKit build's `src/lib/daemon.ts` this pointed at is gone; its React port is `apps/openalpaca-gui/src/lib/connection.ts` — the Tauri commands, called through `src/lib/host/tauri.ts` since Q07 (four since T30: `ensure_daemon_running`, `get_connection_info`, `read_daemon_log_tail`, `await_daemon_stopped`; a fifth from rev 25, `reveal_path`, gone with Q06 (rev 41), when Reveal became the daemon's route) and the `instanceId` guard — and `src/lib/events.ts` — the socket, the backoff and the resync signal.)_

1. `invoke("ensure_daemon_running")` → `{ baseUrl, token, instanceId }` (Tauri command reading `discovery.json`).
2. WebSocket at `${baseUrl.replace("http","ws")}/v1/events?token=…`; reconnect with exponential backoff (base 1s, max 30s, ±20% jitter), reset on open. On reconnect, `invoke("get_connection_info")` and **re-bootstrap fully if `instanceId` changed**, otherwise just re-open the socket.
3. Bearer token from the same discovery payload on every HTTP call. _(Shipped, rev 37: the daemon rotates the token every 12 hours and honours the one it replaced until that one expires (T21), so a call refused `401` re-reads the connection — `invoke("get_connection_info")`, one for every call refused together — and is sent once more when the same `instanceId` names another token; never to a restarted daemon.)_

| UI element                                       | Backend source                                                                                                                                                                                                                                                                               |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ConnectionRow` dot + label + `7f3a`             | WS connection state; `instanceId.slice(0,4)`                                                                                                                                                                                                                                                 |
| Assistant message body                           | `POST /v1/chat` → `{stream_id, lane_key}` → `GET /v1/chat/stream/{stream_id}?token=` SSE `delta {content}` as a live preview; `done.content` **replaces** it                                                                                                                                 |
| `StreamingIndicator`                             | SSE `thinking`; SSE `reasoning {text}` fills its disclosure panel (§3.11)                                                                                                                                                                                                                    |
| Assistant metadata line                          | SSE `done {model, duration_ms, tokens_in, tokens_out}`                                                                                                                                                                                                                                       |
| `RunReportCard` / delegation                     | SSE `done.delegation {task_id, title}`; `workflow_started`                                                                                                                                                                                                                                   |
| `ToolConfirmationBanner` + blocked composer      | SSE `confirmation_requested {request_id, tool_name, tool_arguments}` / WS `tool_confirmation_requested`; answered via `POST /v1/chat/confirmations/{request_id}`                                                                                                                             |
| `ResolutionRow`                                  | local echo of the confirmation response + WS `tool_executed`; WS `tool_confirmation_resolved {outcome: "timed_out"}` writes the `Timed out` row; the response's `404` writes the `Not waiting` row                                                                                           |
| Run status / dots / counts                       | WS `task_status`, `workflow_started`, `workflow_progress`                                                                                                                                                                                                                                    |
| Steer pill on a user message; `workflow_steered` | WS `workflow_steered`                                                                                                                                                                                                                                                                        |
| `follow-up →` composer mode                      | WS `followup_queued`                                                                                                                                                                                                                                                                         |
| Event log rows (`tag`)                           | `tool` ← `tool_executed`/`tool_confirmation_requested`/`tool_confirmation_resolved`; `spawn` ← `subagent_span`; `artifact` ← `artifact_written`; `steer` ← `workflow_steered`; `run` ← `task_status` and the others                                                                          |
| Settings → Tools                                 | `skill_catalog_updated`, `skill_invocation_started/completed/failed`; `extension_state_changed` (a tool's `origin` moves with its extension)                                                                                                                                                 |
| Settings → Extensions                            | `extension_state_changed`, `extension_capability_withheld`, `extension_capability_withdrawn` — the six `plugin_*` variants were deleted with `/v1/plugins*` (ADR-030 §7.3, §9.5)                                                                                                             |
| Settings → Models & keys                         | `llm_call_completed` (token/cost meters), `key_status_changed`                                                                                                                                                                                                                               |
| `spend` in the composer hint + Settings "Today"  | composer: `GET /v1/orchestrator/config.daily_cost_usd`; Settings: `GET /v1/usage/summary?window=today`. `llm_call_completed` only invalidates the usage queries                                                                                                                              |
| `heartbeat`                                      | connection liveness only; not surfaced                                                                                                                                                                                                                                                       |
| Memory view _(shipped)_                          | `GET /v1/memories`, `/search`, `/suggestions`, `/recently-learned`, `/{id}`, `/{id}/history`; `POST /v1/memories` (add), `POST …/{id}` (confirm/archive/edit) and `POST …/{id}/undo`, `DELETE …/{id}` (forget) — each mutation with `If-Match`; WS `memory_changed` invalidates `["memory"]` |
| "Notes used in this answer" _(shipped)_          | SSE `done.memory_used [{id, revision, reason}]`, each note named by `GET /v1/memories/{id}`; live only                                                                                                                                                                                       |
| Settings → Persona _(shipped)_                   | `GET /v1/persona/user` + `ETag`; `PUT /v1/persona/user` with `If-Match`, `409 PERSONA_REVISION_CONFLICT` kept as a draft                                                                                                                                                                     |

---

## 8. Implementation notes and gaps

1. **Translate, do not transplant.** Every inline `style` string built in JS (`cardStyle`, `rowStyle`, `nav()`, `tagStyle`, `toggleStyle`, `badgeStyle`, `pinStyle`, lane bar styles) is a _variant table_. Model them as `cva`/`tv` variants or explicit prop unions — the tables in §3 give every branch.
2. **Fractional font sizes are load-bearing.** `9.5 / 10.5 / 11.5 / 12.5 / 13.5 / 14.5` px appear 150+ times. Do not round.
3. **Density affects only three things:** transcript max-width (720 → 780 — note it gets _wider_, which is what the source says), message gap (30 → 20), run-card padding (`14/15/12` → `11/13/10`, action bar `10/15` → `8/13`). Nothing else.
4. **The aside is one slot, two modes.** Opening an artifact hides the Work pane; `‹ Work` brings it back; `›` collapses the aside entirely. Never render both.
5. **`recentArtifacts` is computed but never rendered** — dead code in the export; ignore it.
6. **No dark mode.** The design is light-only and commits to a warm paper palette. If dark mode is later required it is a new design, not a token flip.
7. **No responsive design.** The artboard is a fixed 1440×900 desktop window. All panes flex, but no breakpoints exist. Minimum sensible window: rail 196 + min transcript ~500 + min aside 300 ≈ **1000px** wide. _(Shipped, T2: the window floor is real — `minWidth: 1000, minHeight: 640` in `src-tauri/tauri.conf.json` — and the chat view alone gives way under it, because refusing to be narrower than the sum of its columns drew the aside outside a 1080-point window. `components/shell/pane-fit.ts` keeps a 440px transcript and collapses the conversation column first, then the aside, when `196 + 440 +` the open columns (each with its 7px resizer) no longer fits. It is collapse-only and runs on mount and on a window resize, so a column re-opened by hand stays open until the next resize. The composer follows: its control cluster wraps to its own row below a 180px textarea, and the model label elides at 150px with the full id on its `title`; on that row the cluster may shrink (`min-w-0`), so when a column re-opened by hand leaves the row narrower than `Attach`, the label and `Send`, the label elides further rather than `Send` being drawn outside the card (rev 22). Work, Library and Settings keep a 1000px floor — none of their columns collapses.)_
8. **Accessibility gaps to close:** no focus-visible styles; only two `aria-label`s in the whole file (the two `›` buttons); the toggle is a `<button>` with no `role="switch"`/`aria-checked`; tabs have no `role="tab"`/`aria-selected`; the palette has no `role="dialog"`/focus trap (it does autofocus its input); status is conveyed by color+text (good) but the pulsing dot has no text equivalent. Add all of these.
9. **Copy is real and reusable.** Placeholders, empty states, hint rows and note strings in the design are well-written; reuse them verbatim except the "WASM plugins" blurb (§5.4), which is factually wrong for this codebase.
10. **`text-wrap: pretty`** is used on every long title and message body. Keep it.

---

## Revision log

- **rev 2 (2026-09-22, branch `chore/deps-upgrade-and-simplify`).** This line and the log start here: every earlier edit is in `git log -- apps/openalpaca-gui/DESIGN_SPEC.md` and is rev 1 by definition. Rev 2 records five commits' worth of surface built to the existing tokens rather than transcribed. The GUI first-run wave (owner decisions D-F, D-G): §5.1's first-run card, drawn when `GET /v1/status`'s `llm.effective_default_model` is `null`; §5.4a, the `Add key` form, its refusal of a switched-off provider and the stored-key rows; the §5.4 _Models & keys_ cell and §5.6's `Add provider` / `Manage providers & keys` rows. The daemon-lifecycle wave (owner decision D-E): §3.32's `StopDaemonDialog` and the Connection card's stopped state; §3.35's `Danger ghost` row now names `Stop daemon` as a second user — no new button variant, because owner decision T25 is pending and its no-change answer is to reuse `dangerGhost`; §5.4's _Connection_ row; §5.5's third overlay; and §5.6's `Reconnect` / `Copy log path` and `Notifications / errors` rows, which say what shipped. Nothing the design drew was restyled.
- **rev 3 (2026-09-22, same branch).** Two review fixes to surfaces rev 2 added, no new token or variant. §3.32's stopped state gains the _stopping_ phase and titles a stop from this window by what `await_daemon_stopped` concluded (`Start daemon` is `Stopping…` and disabled until then), with the `ConnectionRow` words to match. §5.4a's key form waits for an in-flight provider switch (`wait-switch`) before it will save, because the toggle's optimistic cache write is not the daemon's answer.
- **rev 4 (2026-09-22, same branch).** Documentation only, no surface changed. §7's shipped note said `connection.ts` wraps "the two Tauri commands"; since T30 the shell registers four (`ensure_daemon_running`, `get_connection_info`, `read_daemon_log_tail`, `await_daemon_stopped`) and `connection.ts` wraps all of them.
- **rev 49 (2026-12-01, branch `chore/programme-parts-2-3`).** N-GUI-3b (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11; Astra's decisions of 2026-12-01 under the owner's delegation), recorded as built; no new token or variant. §4.5: one action per fresh press of `Esc` — a keydown with `repeat` set or one that belongs to an input method runs no rung; an `Esc` the conversation-title field or a dialog takes stops there; the deny rung names the oldest pending request read at the keydown and sends nothing if that request is no longer the oldest. §3.33: an `Approve` row is never highlighted by opening the palette, a query edit, its arriving or the pointer — when it would be the first row nothing is highlighted — only by ↓, ↑, Home or End, bound to its request, or run by a click; a query edit clears it; a held ↵'s repeat never runs it; and a key that belongs to an input method runs no row and moves no highlight (rev 48 spared the `Approve` row from its ↵ only). The `Approve` row draws the design's row hover (`#F1ECE2`) by `:hover`, since the pointer no longer highlights it.
- **rev 48 (2026-12-01, branch `chore/programme-parts-2-3`).** N-GUI-3 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11; Astra's decisions of 2026-12-01 under the owner's delegation; the owner's ruling of 2026-11-21), recorded as built; no new token or variant. §4.5: the window's `Enter` row is removed — no window binding answers Enter, and Enter approves only from a focused Approve. §3.16: the blocked box is a `role="group"` container named "Pending approval" that takes the keyboard focus for each new head request, waits while the command palette is open or a text field holds the focus (an IME composition included), gives the field the palette was opened from its focus back when the palette closes while a request waits (else the current box takes it), never takes it from a control focused on purpose, and draws the buttons' focus ring, inset. §3.33: the palette's highlight belongs to a row and its target and clears when they go; the `Approve` row approves only while its request is still the one pending, and never on the ↵ that confirms an input method's text; its `↵` is the palette list's own key. §5.6: `↵` is no window binding.
- **rev 47 (2026-12-01, branch `chore/programme-parts-2-3`).** N-GUI-1 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11; Astra's decisions of 2026-12-01 under the owner's delegation): the window keeps the chosen project and the artifact pins per served store; Send and Enter wait while the window first reads which store the daemon serves, and a read that fails is said in one line; no new token or variant.
- **rev 46 (2026-11-23, branch `chore/programme-parts-2-3`).** Q07 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11), recorded as built; documentation only, no surface changed. Every place the GUI reaches the Tauri shell now goes through one host (`src/lib/host/`): TauriHost in the app, and for a plain browser in a development build DevServerHost (`VITE_OPENALPACA_HOST=dev-server`) or FixtureHost. §7's shipped note names `src/lib/host/tauri.ts` as where the four commands are called; items 1-3's `invoke(…)` forms stay the design's words.
- **rev 45 (2026-11-23, branch `chore/programme-parts-2-3`).** M09 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 11), recorded as built; documentation of the stylesheet's form only, no surface changed. The stylesheet's `@layer utilities` block is gone: the `oaP` keyframe now sits in `@theme` with its two timings as `--animate-pulse-oa` (2s) and `--animate-pulse-oa-fast` (1.6s), so `animate-pulse-oa` and `animate-pulse-oa-fast` are Tailwind's own `animate-*` utilities, and the scrollbar rules are `@utility sc`. §1.7 and §1.8 show those forms and §1.9's ready-to-paste copy is the new `styles.css`. Every value is the same and the built CSS sets the same declarations as before.
- **rev 44 (2026-11-21, branch `chore/programme-parts-2-3`).** STOP-WAIT (`tasks/deps-upgrade/programme-plan.md` §3.3; the owner's ruling of 2026-11-21 on OQ-ATTACH-INTERRUPT, option (2)), recorded as built; no new token or variant. A daemon stop now waits, until a second before its 10 s window ends, for an attachment extraction already running, so §3.32's `StopDaemonDialog` no longer says everything stops immediately: its first paragraph reads "Everything OpenAlpaca is doing stops within a few seconds. Nothing is finished first, except a file attachment whose text is being read: it gets up to about ten seconds to finish." (approved by the owner, 2026-11-21). "Your conversations, artifacts, uploads and memories are untouched" is unchanged.
- **rev 43 (2026-11-18, branch `chore/programme-parts-2-3`).** N-PLUG-3 (`tasks/deps-upgrade/programme-plan.md` §3.3), recorded as built; no new token or variant. §5.4's consent row ends with a fixed line of the app's own (`APPROVE_GRANTS`) under the count: approving lets the plugin's program run as you, with the daemon's environment less the master-key variable and your account's file and network access, and its capabilities name what it contributes to agents. The CLI's approve previews say the same. §5.4's rev 12 note now says `Approve` records consent for the plugin's own strings, where it said it grants them.
- **rev 42 (2026-11-18, branch `chore/programme-parts-2-3`).** Documentation only, no surface changed; a review fix to rev 41. §3.31's _Shipped (rev 30)_ note still said a Reveal refusal was the shell's own check in the Tauri process, with no daemon route asked; since Q06 `POST /v1/files/{id}/reveal` runs `store::revealable_path`, answering `409 REVEAL_REFUSED` with the same sentence, and `410 ARTIFACT_PROJECT_MISSING` for a missing project's file.
- **rev 41 (2026-11-18, branch `chore/programme-parts-2-3`).** Q06 (`tasks/deps-upgrade/programme-plan.md` §3.3), recorded as built; no new token or variant. `Reveal in Finder` — the Library header, the `File written` card, the file panel — sends the file's id to the daemon's `POST /v1/files/{id}/reveal`, which checks the file and shows it in its folder itself, answering no path; the shell's `reveal_path` command is gone (§3.31, the `File written` card, the connection plumbing note). Still drawn only inside the app's window; a refusal is the daemon's sentence, toasted as before.
- **rev 40 (2026-11-16, branch `chore/programme-parts-2-3`).** CAPTURE-RETRY (`tasks/deps-upgrade/programme-plan.md` §3.3; `tasks/pending-decisions.md` §1 _Rev 99_ (2), the advisor's pick), recorded as built; no new token or variant. Settings → Connection's PATH line gains its third sentence, for `daemonPath.source` `login-shell-noninteractive`: the login shell's `PATH` without its interactive startup files, read by a second run as a login shell after the interactive run ended before it printed its environment.
- **rev 39 (2026-11-16, branch `chore/programme-parts-2-3`).** Q04 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 4), recorded as built; no new token or variant. §3.6's `ConnectionRow` gains `daemon is starting` (gold) and `version mismatch` (red); the Connection status card's title reads `Daemon is starting` or `Daemon version mismatch`, the shell's sentence (with its remedy for a mismatch) in the `Why the daemon is unreachable` block, and a `GapNote` under the PATH line carries the shell's note on a daemon of another version or an older protocol, never while stopped.
- **rev 38 (2026-11-15, branch `chore/programme-parts-2-3`).** The review of step 4's six commits (`tasks/deps-upgrade/programme-plan.md` §3.3, rev 1.57): the rev 37 bullet below, which T21 (`fe6fc6c3`) left out of this log while it moved the Revision line and § connection plumbing's item 3 to rev 37, is added. No new token or variant; nothing drawn changes.
- **rev 37 (2026-11-15, branch `chore/programme-parts-2-3`).** T21 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 4; `fe6fc6c3`), recorded as built; no new token or variant. The daemon rotates its token every 12 hours and honours the one it replaced until that one expires, so an HTTP call refused `401` reads the connection again (`get_connection_info`, once for every call refused together) and is sent once more when the same `instanceId` names another token, never to a restarted daemon (§ connection plumbing, item 3); nothing drawn changes.
- **rev 36 (2026-11-15, branch `chore/programme-parts-2-3`).** N-DAEMON-2 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 4), recorded as built; no new token or variant. Settings → Connection's PATH line names the variables passed beside the `PATH` from the login shell (`daemonPath.passedKeys`, as `[daemon.env] passthrough_keys` lists them), by name, never their values.
- **rev 35 (2026-11-15, branch `chore/programme-parts-2-3`).** Q21 (`tasks/deps-upgrade/programme-plan.md` §3.3, step 4), recorded as built; no new token or variant (`GapNote`). Settings → Connection's status card gains the PATH line: the source of a daemon this app spawned (`login-shell` or `fallback-list`, with the fallback's reason) and the capture's milliseconds, from the shell's `daemonPath`; never the `PATH`; nothing for another daemon or while stopped.
- **rev 34 (2026-11-07, branch `chore/programme-parts-2-3`).** C5 of the subagent brief design (§2.7 R-4), recorded as built; no new token or variant (`Tag`'s existing `neutral` and `warn` tones, the existing `text-sm`, `amber-ink` and `faint`). §5.4's Agents blurb gains a second shipped note: the source tag per row, the `Withheld` row's description and error, and a line per `not_used` entry and per warning.
- **rev 33 (2026-11-07, branch `chore/programme-parts-2-3`).** C3a of the subagent brief design (§2.4 L-4a, §2.7 R-4's switched-off chip, §7 O-1 (b)), recorded as built; no new token or variant. §5.4's Agents blurb gains a shipped note: a row whose `state` is `"disabled"` gets a neutral `Switched off` tag, `Switched off by <path>` as its description, and its switch drawn off and disabled; §5.6's Settings-toggles row says the same. The other source chips of R-4 ("Built in", "Yours", …) are C5's.
- **rev 32 (2026-11-06, branch `chore/programme-parts-2-3`).** PAUSE-OFF (`tasks/deps-upgrade/programme-plan.md` §3.3, step 3c; the owner's answer of 2026-11-06), recorded as built; no new token or variant. §3.19's shipped note: the pause slot holds `Resume` on a paused run and `Start now` on a queued one and is otherwise empty — `pauseAction` gives a running run no descriptor and `liveRunActions` leaves it out — because the daemon refuses `pause` on every surface until a later design (the route's `409` with the chat's sentence, `openalpaca tasks pause` before any request). The design's own `"Pause"` label is unchanged above, withheld rather than deleted.
- **rev 31 (2026-10-10, branch `feat/markdown-memory`).** Storage design Stage 2's final fix wave (F-E, F-F, the residual passes X-R and X-G, and the second residual pass Y), recorded as built; no new token or variant. Its sentences sit in the rev 30 notes of the sections they correct, which is where rev 30 first folded them in, with no rev of their own; this entry gives them one (the lead's ruling R-T34), and Y's corrections were made inside it rather than as a rev 32 (the brief named this entry). §3.27, §3.29 and §3.30 list a result file the daemon marked missing (`include_missing=true`); the Library's row (§3.30) carries a warn-tone `missing` tag, and Work's `Written in the project` rows (§3.27) carry none; a read that finds the file clears the mark, and the tag goes at once after the Preview's text read, which re-reads the row and the lists, and at the list's next refresh after an image's load, an `Open` or an `Export`. §3.31 and §3.23 say how the Preview reads such a file again and what its notes say — a marked image that does not load says the file could not be read the last time it was asked for, not at its path or its project gone or moved, in place of the placeholder's "Export or Open opens it" (§3.25f's placeholder keeps its own sentence for any other image), and promises only that it is loaded again the next time the preview is opened; an open preview tries again when the row comes back unmarked (§3.25f's shipped note); a marked binary or too-large file says the same and what it is, naming neither Export nor Open — that `Open`, `Export` and the Preview show the daemon's `ARTIFACT_PROJECT_MISSING` sentence for a missing project's file and that `Reveal in Finder`'s refusal of it is the shell's own check with the same sentence, that `Open` is decided again on what the file resolves to — a result file's or a by-product's — opens a by-product only inside its folder in the store and answers a file no longer there `410 ARTIFACT_GONE`, and that every toast and note draws an agent's file name escaped; §3.30's badge reads `SRC` for a derived extension that is not letters and digits; §3.14's write and edit cards name the file an in-project link leads to, and only a file `send` carries a preview; §3.12's pre-edit copy is `file_write`'s and `file_edit`'s — a shell command's changes keep none.
- **rev 30 (2026-10-10, branch `feat/markdown-memory`).** Storage design Stage 2's app surfaces (slice S6a) and card previews (slices S2 and S4b), recorded as built; no new token or variant (the `project` tag is the neutral `Tag`, the results chip a `KindFilterChip`). §3.12 and §3.23: the `File written` card and the file panel for a file written into a project (`in the project`, no version, Preview alone, `Open` only when `openable`). §3.27 and §5.2: Work's `Written in the project` card. §3.29, §3.30 and §5.3: the Library's `Results in the project` chip, the row's `project` tag and the project's name. §3.31: the detail's meta row, tabs, `Open` rule, `Export`'s base name and Reveal's project roots. §3.14: `shell_execute`, `file_write`, `file_edit` and `send` carry a daemon-authored preview composed from the working folder and the call's own path and strings — the daemon escapes and cuts it — and its Learning v2 note now says that until rev 30 only `memory_confirm`'s card carried a preview. The Projects list's `missing` tag also marks a root that no longer leads to itself, and the `Re-point…` dialog says such a folder is gone or has moved (storage design ST-23, slice S0). §3.12's note says what stands in for a result file's versions — the content it had before an agent replaced or edited it, kept in the conversation's log — and names git's history only where the project is a repository, since a chosen folder with no git is a project too (the slice review's I1).
- **rev 29 (2026-10-08, branch `feat/markdown-memory`).** Storage design Stage 1's residual fix pass (X2), recorded as built; no new token or variant. Since the final fix wave a queued run refuses a re-point as a running one does (the daemon counts `queued`, `running` and `paused`, again inside the re-point's transaction), so `RepointProjectDialog` keeps `Re-point` off and draws its in-flight line for `active_tasks` + `queued_tasks` — both fields `GET /v1/workspaces?path=` already sends. (X7, no app change:) the daemon's `WORKSPACE_EXISTS` for a path of another project's unfinished re-point now names the restart that finishes it rather than a delete, which is refused until then; the dialog shows the daemon's sentence as before.
- **rev 28 (2026-10-08, branch `feat/markdown-memory`).** Storage design Stage 1's final fix wave, recorded as built; no new token or variant. The Connection section's Project card keeps the project's id beside its root (`oa-project` is `{root, id}`) and follows a project re-pointed from the CLI or another window, with a toast; its unresolved note says the folder may have moved and what to press. `RepointProjectDialog` stays off after a count it could not read and draws, instead of counts, a sentence when the daemon reads the root as another project or none; `DeleteProjectDataDialog` does the same for a plan that is another project's, names the by-product rule only when a by-product is kept, and a delete that did not finish closes on a toast saying so. Rev 27's entry and the Project card's `Use` say the nearest recorded project or git repository at or above the folder, as the daemon resolves it.
- **rev 27 (2026-10-08, branch `feat/markdown-memory`).** Storage design Stage 1's app half (§9 _App_, slice S5b), recorded as built; no new token or variant. Settings → Connection: the Project card's `Use` asks `POST /v1/workspaces` and keeps the root it answers — the nearest recorded project or git repository at or above it, else the folder itself — and the card names the root `GET /v1/status` resolves the window's path to, not the typed text; the moved-project re-base offer is gone with the in-project store that recorded a move. New beside `StopDaemonDialog`: the Projects list (`GET /v1/workspaces`, a `missing` tag, `this window`), `RepointProjectDialog` (counts from a fresh `GET /v1/workspaces?path=`, a `primary sm` confirm, the folder picker) and `DeleteProjectDataDialog` (the plan from a dry run, the danger ghost, no typed word; a partial delete keeps the project listed and asks for a second). §5.4's Connection row, §5.5's overlays and §5.7's `This project` reason follow.
- **rev 26 (2026-10-03, branch `feat/markdown-memory`).** The Library says what path a file was written as (Round G, follow-up W3), recorded as built; no new token or variant. Since G2 a `file_write` artifact's `summary` is the path as written while its name may be `01-makefile-1a2b3c4d.bin`, and the Library drew no `summary`. §3.31's header now draws a summary that is not blank on one muted line (`text-base`, `text-muted-fg`, `truncate`, its full text on `title`) between the `<h2>` and the meta row; nothing in the list row changes.
- **rev 25 (2026-10-03, branch `feat/markdown-memory`).** Open and Reveal in Finder for artifacts (Round G, G4), recorded as built; no new token or variant. §3.31: the header's `Reveal`, which always opened the file in its default app, is labelled `Open`, and a fourth ghost sm, `Reveal in Finder` (`Show in folder` off macOS), shows the file in its folder through the Tauri shell's fifth command, `reveal_path`, which admits only a regular file in an OpenAlpaca store; it is drawn only inside the app's window. §3.12 gains a shipped note for the `File written` card, and §3.23 one for the file panel's meta row: both carry `Open` and `Reveal in Finder` as ghost xs. §5.3, §6's `Export` / `Reveal` row and §7's command list follow.
- **rev 24 (2026-10-03, branch `feat/markdown-memory`).** The approval card that came back (Round G, G1), recorded as built; no new token or variant. §3.14's shipped note: `GET /v1/chat/confirmations` seeds the cards on every entry into the chat view too, only from a read made since the view opened, and never a prompt the daemon has said is over — a list read before a trip to another view had drawn answered cards again over their own `Approved` rows. §3.15 gains a fourth label, `Not waiting`: a click on a card the daemon no longer holds is refused `404`, and the card settles with a plain sentence instead of staying up. §4.4's confirmation handlers gain a shipped note: `approveAlways`'s toast only on the daemon's acceptance, and an answer sent once. §7's `ResolutionRow` row names the `404`.
- **rev 23 (2026-10-02, branch `feat/markdown-memory`).** The continuity fix round's `asked` (design 11 rev 1.7, F3) had reached the wire (`SessionView.working_state`) but not the card or the `WorkingState` type (Track D, D4 observation 1). §2.2's card draws it as an `Asked` list between `Done` and `Decided`, in the order the daemon renders the state, every item through `EscapedText`. No new token or variant.
- **rev 22 (2026-10-02, branch `feat/markdown-memory`).** A layout fix (Track D, D4 defect 2), no new token or variant: with the conversation column re-opened by hand in a 1080-point window the chat column was ~244px, the composer's cluster had wrapped to its own row as §8.7 says, and — being `flex-shrink:0` — kept its natural width, so `Send` was drawn ~71px outside the card. The cluster is `min-width:0` now: where the row fits nothing changes (line breaking reads the cluster's full width), and on its own row the model label elides further first. The textarea's 180px floor is unchanged, so below a ~244px column the message box itself still overflows.
- **rev 21 (2026-10-02, branch `feat/markdown-memory`).** Copy only (Track D, D3 defect 1): §5.7's list meta read `1 notes` with one note; it is `1 note`, and `N notes` / `N+ notes` otherwise (`noteCount`, `views/memory/copy.ts`).
- **rev 20 (2026-10-02, branch `feat/markdown-memory`).** A fix from the packaged build's GUI session on a local model (Track D, D4 defect 1), no new token or variant: §7's _Notes used in this answer_ lived on the live row only, which gives way to its stored copy as soon as `done`'s invalidation brings the history back — one round trip, so a person never saw it. The stored row that replaces the live one now keeps the frame's `memory_used` and `attachments_skipped` while the view keeps the conversation, through later turns; a switch of conversation, a trip to another view or a reload still drops both.
- **rev 19 (2026-09-29, branch `track-b`).** The continuity design's GUI (`tasks/memory-redesign/11-continuity-design.md` §5, owner decisions CQ-5 and CQ-7), recorded as built: §2.2 gains a _Shipped addition_ note — the aside's **Working state** card above the Work pane (collapsible, open by default, the topic, goal, done / decided / open lists, next and refs, `updated <relative>`, the empty state, every string through `EscapedText`), `Start fresh` in a row under the conversation column's header, and the transcript's _Continuing from_ line from `done.continued_from`; §5.1 names the card in mode (a) and the line among the edge states. No new token or variant.
- **rev 18 (2026-09-27, branch `feat/markdown-memory`).** The L8 close-out (design 09 rev 3.41), recorded as built. §5.7: a suggestion's row lists each metadata field it changes — `GET /v1/memories/suggestions`' new `changes`, the note's values then the suggestion's, escaped and counted like the titles — and Alpaca's own suggestion carries no _Why_, since its body may copy the note's old reason. §3.14: the preview is "composed from the notes, never from the call's arguments" (it said "never the model's text", false since LQ11 for the chat model's own suggestion), and gains the `Changes:` line.
- **rev 17 (2026-09-26, branch `feat/markdown-memory`).** The third review of rev 14, recorded as words only. §3.14's shipped note said the escape draws "every hidden or invisible character"; it now says the set is Unicode's classes (control, format, default-ignorable, unassigned and private-use characters, every blank but a plain space) and that a letter a particular font happens to draw as an empty cell (U+16910, a Bamum letter, in JetBrains Mono) is outside it, since no Unicode class names such letters. Nothing drawn changes. No new token or variant.
- **rev 16 (2026-09-26, branch `feat/markdown-memory`).** The second review of rev 14, recorded as built. §3.14: the escape also draws every private-use code point (the hidden-characters spec's A32). The card's own fonts draw one as a box, so the card was not the surface at risk, but Apple's system fonts draw some of Apple's corporate-use block as nothing, with no width, in the chat apps a prompt is also read in, and the set is one table for every surface. No new token or variant.
- **rev 15 (2026-09-26, branch `feat/markdown-memory`).** The first review of rev 14, recorded as built. §3.14: the eyebrow draws the tool's name as written (`text-transform:none` on the name; OpenAlpaca's words keep the capitals), since capitals folded names that differ as written into one; and a lone command also steps aside to JSON when a combining mark starts or ends it, since one mark on a trailing space hid that space again. No new token or variant.
- **rev 14 (2026-09-26, branch `feat/markdown-memory`).** The final reviews of the approval surfaces, recorded as built. §3.14: the escape also draws every unassigned code point (the hidden-characters spec's A22), and a lone command steps aside to JSON when it is empty or starts or ends with whitespace, so its quotes show where it ends. §5.7: a candidate's table is drawn as its rows, one wrapping line each, since a `<table>` past about 26 columns scrolled its far cells out of sight; a candidate's aliases, tags and fact key are drawn under its text and counted; a candidate made only of characters the escape shows is drawn as its escapes; and the Suggestions card ends a text the daemon served cut with how much the cut left out. No new token or variant.
- **rev 13 (2026-09-26, branch `feat/markdown-memory`).** The second review of rev 12's surfaces, recorded as built. §5.7: a candidate's table keeps every cell of a row wider than its header (`parseProse`'s `keepEveryCell`, set with `wrapAnywhere`), since its count covers the whole text and Confirm adopts it. §5.4: a denied plugin's consent row names what `Approve` grants. §3.14's preview note: the preview quotes and counts the fields the Suggestions card serves, and its count line takes its bytes from the two texts. No new token or variant.
- **rev 12 (2026-09-25, branch `feat/markdown-memory`).** The approval escape reaches the Memory view's decisions and the Extensions consent row, recorded as built. §5.7 gains a _Shipped_ note: the Suggestions card, a Recently learned row and a candidate's detail draw hidden characters as §3.14's `EscapedText` (the candidate's Markdown and its "would replace" copy in the plain-text form), count them in §3.14's words, and wrap whatever holds an escape — a candidate's code blocks and tables through `MessageBody`'s new `wrapAnywhere`. §5.4 gains one for the consent row: the id, what it asks for and the version escaped and counted, the id wrapping (`wrapName`), the version bounded at 12rem (`wrapMeta`). §3.14's preview note says the daemon's preview ends with a line counting what it left out. No new token or variant.
- **rev 11 (2026-09-25, branch `feat/markdown-memory`).** The second review of the approval surfaces' hidden characters, recorded as built. §3.14's escape span now also draws, in the command box, every space but a plain one — a no-break, ideographic or braille blank, a run of which wrapped into empty lines between a command's head and its tail — and, everywhere it escapes, U+FFFC OBJECT REPLACEMENT CHARACTER, which macOS draws as an empty cell; the names' extra is a line break and a tab. The shipped note's "no control character" is corrected to "no C0 control character": a DEL or C1 control keeps a lone command bare and is drawn as an escape. No new token, variant or primitive.
- **rev 10 (2026-09-25, branch `feat/markdown-memory`).** The review of the approval surfaces' hidden characters, recorded as built. §3.14: the card is `overflow-wrap:anywhere` (a run with no break opportunity used to run past the command box, behind a scrollbar macOS does not draw), a lone command holding a control character is shown as the pretty JSON, and with several prompts pending the one the composer answers carries the answer box's red border and says so, the others their place. §3.16a, §3.19 and §3.33 add "its card shows N hidden character(s)" beside the tool's name when the request holds any; §3.16a and §3.33 add "oldest of N pending". Existing tokens only (`#C0432B`, `#8C2F1E`); no new variant or primitive.
- **rev 9 (2026-09-25, branch `feat/markdown-memory`).** Hidden characters on the approval surfaces, recorded as built: §3.14 gains a _Shipped_ note — the escape span (`EscapedText`, `#8C2F1E` on `#F7E7DE`, radius 3px), the one-line count under the command box in the words the CLI and the chat connectors print, the command box's `dir="ltr"` and `unicode-bidi: isolate` — and names §3.15, §3.16a, §3.19 and §3.33 as showing the tool's name the same way. Existing tokens only; the preview is not escaped.
- **rev 8 (2026-09-24, branch `feat/markdown-memory`).** A re-review fix to slice L3: §5.7's detail column gains `Keep mine` (`ghostSm`) beside a suggestion's `Replace` — the undo route and the card's _"Kept your note"_ toast — because the card drops a suggestion whose note was archived or replaced another way, the daemon refuses that suggestion's Replace and its refusal names Keep mine, and the detail offered only Forget. No new token, variant or primitive.
- **rev 7 (2026-09-24, branch `feat/markdown-memory`).** The review of slice L3, recorded as built: §5.7's Suggestions card labels X's excerpt `Yours` only when the owner wrote X (saved, edited by hand or imported) and `Current` for a note learning wrote, and a suggestion whose own text changed after learning wrote it says who wrote it now (_"Edited by you · suggested on <date>"_ and the like) instead of _"Inferred from the conversation"_; §7's Memory view row lists `GET /v1/memories/suggestions`. No new token, variant or primitive.
- **rev 6 (2026-09-24, branch `feat/markdown-memory`).** Learning v2 slice L3 (design 09 §3.5, owner decision MD-11), recorded as built: §5.7's **Suggestions** card above Recently learned — the question, both texts, the reason, whose words and when, `Replace` (confirm with `target_revision`) and `Keep mine` (the undo route), their toasts; a recently-learned replacement row naming the note it replaced and its undo toast; the detail's `Replace` for a suggestion; the candidate explanation following the origin. No new token, variant or primitive.
- **rev 5 (2026-09-24, branch `feat/markdown-memory`).** The memory redesign's GUI (plan row 3.9, owner decisions G30 and MD-9), recorded as built: §2.4a the Memory view's layout — the Library's two columns, a fixed 326px list with no resizer; §2.1's nav note and §5's intro (a fifth view on `⌘4`); §4.2's shipped state keys; §5.4's ninth section, its blurb and §5.4b the Persona editor; §5.4's Conversations note (memory has its own view and nothing ages it); §5.4a's cold-start sentence without the embedding download the redesign removed; §5.6's shortcut row; §5.7 the Memory view — placement, list and detail, the three design sentences and this build's other copy, "Notes used in this answer" (live only) and invalidation on `memory_changed`; §7's three wiring rows. No new token, variant or primitive.
