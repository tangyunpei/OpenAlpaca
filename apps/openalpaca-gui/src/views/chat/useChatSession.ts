/**
 * The chat view's glue: history, the live SSE turn, confirmations, run reports.
 *
 * Everything stateful about a chat lane lives here so `ChatView` stays a
 * layout. The streaming machine itself is *not* re-implemented — `useChatStream`
 * owns the SSE contract; this hook only decorates it with the things
 * the design shows around a turn.
 *
 * Honest wiring, gap by gap:
 *   * Steering (GAP-02, closed) is `POST /v1/tasks/{id}/steer`: it addresses
 *     the run the composer is aimed at, not whatever the lane happens to be
 *     running, and it answers `accepted`/`inbox_depth` synchronously. It is
 *     *not* a chat turn — nothing is persisted for it — so the transcript row
 *     is session-local, like the run reports beside it. Every refusal code
 *     gets its own toast; a steer that did not land never looks like one that
 *     did.
 *   * Queueing a follow-up (GAP-03, closed) is
 *     `POST /v1/lanes/{lane_key}/followups`: it parks the text on the lane and
 *     the daemon runs it when the current workflow finalizes. Like a steer it
 *     is not a chat turn, so its transcript row is session-local; unlike a
 *     steer it is addressed at the *lane*, and `source_task_id` records which
 *     run it was queued behind. Every refusal code gets its own toast.
 *   * `Always allow` sends `approval_scope: "entire_tool"`, which the daemon
 *     now honours for the rest of the session (GAP-01, closed) — the toast
 *     uses the design's own copy (§4.4): `{tool} added to the allowlist — it
 *     won't ask again`.
 *   * **GAP-23 (closed)** a stored message carries the run it started or
 *     reported on, and a report carries the files its run produced, so the run
 *     pill and the artifact chips are read off history. The recap *card* is
 *     still built here from the delegation this client started plus the
 *     `task_status` frames it saw: the status, duration and summary it prints
 *     are on those frames and on no stored message.
 *   * The blocked run is the `task_id` the confirmation frame carries, with
 *     `agent_status`'s `agent_id → current_task_id` as the fallback for a
 *     frame that has none. When neither answers it stays `null` rather than
 *     being guessed.
 *
 * Three rules keep this window honest about *whose* conversation it is showing:
 *   * the transcript is the conversation's **tail**, read in two calls, because
 *     `GET /v1/chat/history` pages oldest-first (R78);
 *   * everything session-local — reports, artifacts, steers, resolutions, the
 *     finished SSE turn — is cleared when the daemon reports a different
 *     conversation, so nothing follows the user out of one and into the next;
 *   * `/v1/events` is daemon-wide, so run and confirmation frames are filtered
 *     on the lane they name. A confirmation from another lane must never block
 *     this composer: answering one with `Always allow` would widen a foreign
 *     agent's run.
 */

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ASSISTANT_NAME,
  escapeConfirmation,
  executedResolutionNote,
  formatDurationMs,
  notWaitingResolutionNote,
  resolutionNote,
  settlingRun,
  shortTitle,
  timedOutResolutionNote,
  type DraftAttachment,
  type Resolution,
  type ToolOwner,
  type ToolRun,
} from "@/components/chat";
import { toUiStatus, type UiStatus } from "@/components/ui";
import { useAgentTemplates } from "@/hooks/useAgents";
import {
  isNoLongerPending,
  useChatHistory,
  useChatStream,
  usePendingConfirmations,
} from "@/hooks/useChat";
import { useServerEvent } from "@/hooks/useDaemonEvents";
import {
  useCancelFollowup,
  useFollowups,
  useQueueFollowup,
} from "@/hooks/useFollowups";
import { useTasks } from "@/hooks/useTasks";
import { escapeHiddenLine } from "@/lib/hidden-chars";
import { followupErrorMessage, type FollowupRecord } from "@/lib/api/followups";
import { sessionErrorMessage } from "@/lib/api/sessions";
import { steerErrorMessage, steerTask } from "@/lib/api/tasks";
import type {
  ApprovalScope,
  AttachmentRef,
  PendingConfirmation,
} from "@/lib/api/types";
import type { ContinuedFrom } from "@/lib/chat-stream";
import { isConfirmationOver } from "@/lib/confirmations-over";
import { ApiError } from "@/lib/http";
import { isTerminalRunStatus } from "@/lib/query-client";
import { useProjectStore, workspaceOption } from "@/stores/project";
import { useSessionSelection } from "@/stores/session";
import { useStoreScope } from "@/stores/store-scope";
import { useUiStore, type ComposerMode } from "@/stores/ui";

import {
  canRefill,
  currentOrigin,
  showsAt,
  useDraft,
  type SendOp,
} from "./draft-store";
import { useResolutions } from "./resolution-store";
import {
  ACCEPTED_REPLY_FAILED,
  classifySendFailure,
  isAttachmentRefusal,
  SEND_STATUS_UNKNOWN,
} from "./send-outcome";
import {
  buildTranscript,
  persistedLiveTurn,
  type AnsweredTurn,
  type ConfirmationEntry,
  type PendingTurn,
  type RunReportData,
  type SteerEntry,
  type TranscriptItem,
  type WrittenArtifact,
} from "./transcript-model";
import { useComposerAttachments } from "./useComposerAttachments";

/**
 * Whether a confirmation the daemon reports is this window's to answer.
 *
 * One rule for both ways a prompt reaches this view — the live
 * `tool_confirmation_requested` frame and the `GET /v1/chat/confirmations`
 * snapshot S9 added — because accepting one is what blocks this composer and
 * its approval box, and answering a foreign run's prompt from here (with
 * `Always allow`, worse) is exactly what the lane filter exists to prevent.
 *
 * Three things make a prompt this window's, in the order they are trusted: it
 * is this stream's own, it belongs to a run this lane started, or its lane is
 * this one. A `lane_key: null` prompt is **kept**: `SandboxPolicy` carries a
 * lane only on the main-loop policy, so every confirmation raised inside a
 * workflow arrives with none, and dropping those would leave the GUI's own
 * background runs unanswerable. The snapshot's rows carry no `stream_id` at
 * all, which is why it is optional here.
 */
export function confirmationBelongsHere(
  frame: {
    stream_id?: string | null;
    task_id: string | null;
    lane_key: string | null;
  },
  context: {
    streamId: string | null;
    laneKey: string | null;
    startedHere: (taskId: string) => boolean;
  },
): boolean {
  const streamId = frame.stream_id ?? null;
  if (streamId !== null && streamId === context.streamId) return true;
  if (frame.task_id !== null && context.startedHere(frame.task_id)) return true;
  return frame.lane_key === null || frame.lane_key === context.laneKey;
}

/**
 * What the daemon calls the main loop on a tool call (T4) —
 * `openalpaca_core::orchestrator::MAIN_LOOP_AGENT_ID`. Not a template id: no
 * template list will ever hold it.
 */
export const MAIN_LOOP_AGENT_ID = "orchestrator";

/**
 * What to call the agent a confirmation card is waiting on — one rule for both
 * ways a prompt reaches this view (G10).
 *
 * The two paths used to disagree about the same prompt: live it read "Lead
 * Agent", and the card restored from `GET /v1/chat/confirmations` after a
 * reload read "lead_agent". Neither path was wrong — they had different
 * information. The name came from the `agent_status` map, which is built from
 * *frames*, and frames are live-only: a window that opened after the agent was
 * spawned has none, so it fell through to the raw id.
 *
 * Both prompts carry the same thing — the **template** id ("The agent template
 * that asked", `routes/chat_types.rs`) — so the daemon's own template list is
 * the name table that survives a reload, and it is asked first. The live map
 * stays behind it for the ids it does answer: a non-singleton instance
 * (`code_agent::a1b2c3d4`) is in no template list, and a window whose template
 * list has not loaded yet still has whatever it has seen. The raw id is the
 * last resort, never a guess: `general_agent` is called "General Purpose
 * Agent", so there is no titlecasing rule to invent here.
 *
 * One id answers before any table (T4): the main loop is not an agent template
 * and is in no template list, so it fell all the way through to the raw id —
 * and until the daemon gave it one, to the literal `unknown`. It is the
 * assistant the person is already talking to, and it is named that.
 */
export function agentDisplayName(
  agentId: string,
  templateNames: ReadonlyMap<string, string>,
  instanceName?: string,
): string {
  if (agentId === MAIN_LOOP_AGENT_ID) return ASSISTANT_NAME;
  const template = templateNames.get(agentId);
  if (template !== undefined && template !== "") return template;
  // `AgentStatusChanged.name` is empty when the instance could not be
  // resolved (GAP-07), and an empty name is not a name.
  if (instanceName !== undefined && instanceName !== "") return instanceName;
  return agentId;
}

/** Constant identities: `useServerEvent` keys its subscription off the list. */
const RUN_EVENTS = ["workflow_started", "task_status"] as const;
const AGENT_EVENTS = ["agent_status"] as const;
const CONFIRM_EVENTS = ["tool_confirmation_requested"] as const;
const CONFIRM_RESOLVED_EVENTS = ["tool_confirmation_resolved"] as const;
const TOOL_EVENTS = ["tool_executed"] as const;
const ARTIFACT_EVENTS = ["artifact_written"] as const;
const SESSION_EVENTS = ["session_changed"] as const;

/**
 * How many messages one read of `GET /v1/chat/history` asks for.
 *
 * It is a **window**, not a bound on the conversation: the route pages
 * `ORDER BY created_at ASC` with `limit`/`offset`, so asking without an offset
 * returns the conversation's *opening*. Two rows land per turn, nothing prunes
 * or rotates a session by size, and ~50 turns therefore push every recent turn
 * out of a head page — which is what the transcript is built from.
 */
const HISTORY_LIMIT = 100;

interface StartedRun {
  title: string;
  startedAt: string;
}

interface ConfirmationMeta {
  at: string;
  /**
   * Who asked, as the daemon names them — the agent **template** id on both
   * paths. The display name is resolved from it at render time by
   * `agentDisplayName`, not frozen here: the template list can answer after
   * the card is drawn, and a name frozen from an empty map is what made the
   * live and restored cards of one prompt disagree (G10).
   */
  agentId: string | null;
  /**
   * The run the daemon is blocked on, straight off the frame. `null` for a
   * confirmation raised outside a workflow — the main loop's own — and for a
   * daemon too old to carry it, in which case the `agent_status` map is the
   * fallback.
   */
  taskId: string | null;
}

/**
 * How long a card is immune to being retired by a snapshot that does not list
 * it (T1).
 *
 * The snapshot is a read of what was pending when the daemon answered, and a
 * prompt raised *while that GET was in flight* is legitimately absent from it.
 * Retiring such a card would be the original bug with the sign flipped — the
 * daemon still waiting, the person no longer able to answer — so a card has to
 * have been on screen for longer than any plausible round trip before the
 * absence counts as evidence. Localhost answers in single-digit milliseconds;
 * two seconds is three orders of magnitude of headroom and still settles a
 * timed-out card within one poll.
 *
 * The sighting it is measured from is {@link useChatSession}'s own, taken off
 * the rendered card list rather than off one transport (R2): a card the SSE
 * frame drew and the WebSocket twin never described has no `confirmationMeta`
 * entry, and reading "no record" as "old enough" is the same bug again.
 */
export const SNAPSHOT_SETTLE_GRACE_MS = 2_000;

interface AgentRecord {
  name: string;
  taskId: string | null;
}

export interface ActiveRun {
  id: string;
  title: string;
  status: UiStatus;
}

export interface ChatSession {
  items: TranscriptItem[];
  historyLoading: boolean;
  historyError: Error | null;
  laneKey: string | null;
  /**
   * The conversation this transcript came from, as the daemon reported it —
   * `null` on a lane that has never held a turn. Not a local memory of what
   * was clicked: the sidebar highlights this.
   */
  sessionId: string | null;

  draft: string;
  setDraft: (value: string) => void;
  send: () => void;
  sending: boolean;
  /** A steer's or a queued follow-up's refusal (a chat send's is `sendOps`). */
  sendError: string | null;
  /**
   * The chat sends that did not plainly succeed, made from where the box is
   * now (N-GUI-2): each with its status line, and what was kept read-only.
   */
  sendOps: SendOp[];
  discardSendOp: (id: number) => void;

  /**
   * The files this turn will carry (U5), in pick order.
   *
   * They ride a **chat** turn only: neither `POST /v1/tasks/{id}/steer` nor
   * `POST /v1/lanes/{lane}/followups` takes attachments, so a steer leaves the
   * chips where they are for the next ordinary send rather than dropping them.
   */
  attachments: DraftAttachment[];
  /** A pick that never became a chip — the 11th file. */
  attachmentError: string | null;
  attachFiles: (files: readonly File[]) => void;
  removeAttachment: (key: string) => void;

  blocked: boolean;
  /** The tool the daemon is waiting on, if any. */
  pendingToolName: string | null;
  /**
   * The hidden characters that request holds — name, arguments and agent, the
   * card's own count (`escapeConfirmation`) — which the composer's bar, the
   * palette's row and the run card say beside the name they show. 0 when
   * nothing is pending.
   */
  pendingHidden: number;
  /**
   * How many prompts are pending. `approve`, `deny` and `alwaysAllow` answer
   * the oldest — the one `pendingToolName` names — and the composer's bar and
   * the palette's row say so when there is more than one.
   */
  pendingCount: number;
  /**
   * Its approval is good for this call only (design 09 §4.2): the composer
   * offers no *Always allow*, and `alwaysAllow` does nothing.
   */
  pendingPerCall: boolean;
  /** The run holding that confirmation — `null` when it cannot be resolved. */
  blockedRunId: string | null;
  /**
   * The request the composer's approval box answers — the oldest pending,
   * the one `pendingToolName` names — or `null` when nothing is pending. The
   * box is keyed by it, and the palette's `Approve` row is bound to it
   * (N-GUI-3).
   */
  pendingRequestId: string | null;
  answering: boolean;
  approve: () => void;
  deny: () => void;
  /**
   * Escape's deny, bound to the request the keypress found: dispatched only
   * while that request is still the oldest pending one.
   */
  denyRequest: (requestId: string) => void;
  alwaysAllow: () => void;

  /**
   * The snapshot of prompts a run is waiting on could not be read (V9).
   *
   * Live frames are unaffected — this is only the seed S9 added — but a window
   * that opened while a background run was blocked then shows no card and the
   * run sits on the prompt until it times out. That is worth a line, for the
   * same reason `historyError` is: a silent failure here looks exactly like
   * "nothing is waiting".
   */
  confirmationsError: Error | null;

  activeRuns: ActiveRun[];
  steer: { mode: ComposerMode; label: string } | null;

  /**
   * The previous conversation the latest turn was given (design 11 §4 (b),
   * §5) — `done.continued_from` — or `null`. Live only: kept from one `done`
   * to the next, so it does not blink while a turn runs, and dropped with
   * the conversation.
   */
  continuedFrom: ContinuedFrom | null;

  /** The lane's pending follow-up queue, oldest first (claim order). */
  followups: FollowupRecord[];
  /** The queue could not be read; items may still be pending. */
  followupsError: Error | null;
  cancelFollowup: (followupId: number) => void;
  /** The row a cancel is in flight for. */
  cancellingFollowupId: number | null;
}

/**
 * The report card's word for a run that stopped.
 *
 * Which statuses stop a run is `isTerminalRunStatus`'s to say — the same list
 * `query-client.ts` invalidates the transcript on, so a status added there
 * cannot quietly stop carding here. `interrupted` (§5.6b, the daemon went away
 * mid-run) is terminal and must not read as "failed".
 */
function reportStatus(status: string): RunReportData["status"] {
  if (status === "completed") return "done";
  if (status === "cancelled") return "cancelled";
  if (status === "interrupted") return "interrupted";
  return "failed";
}

export function useChatSession(): ChatSession {
  // The conversation the sidebar has resumed, if any. `null` — the default —
  // asks the daemon for the lane's active session, which is the state R48
  // needs in order to open a new conversation when the project changes.
  const selectedSessionId = useSessionSelection((s) => s.selectedId);
  const selectedWorkspaceId = useSessionSelection((s) => s.selectedWorkspaceId);
  const sessionArg =
    selectedSessionId === null ? {} : { sessionId: selectedSessionId };

  /**
   * The transcript is the conversation's **tail**, in two calls (ruling R78).
   *
   * `GET /v1/chat/history` pages oldest-first, so one call with no offset is
   * the conversation's opening — for a long-lived conversation, turns 1–50,
   * for ever, with the recent ones never shown and the previous turn vanishing
   * as the next starts (`showsLiveTurn` retires a row only when the fetched
   * page contains it). This mirrors what the CLI's `chat --resume` does with
   * the same route: the first call is the length probe, and once `total` is
   * known the second asks for the last page of it. The route contract is
   * unchanged — no new parameter, no new meaning for `offset` — and the extra
   * round trip happens only on a conversation long enough to need it.
   */
  const historyProbe = useChatHistory({ limit: HISTORY_LIMIT, ...sessionArg });
  const tailOffset = Math.max(
    0,
    (historyProbe.data?.total ?? 0) - HISTORY_LIMIT,
  );
  const historyTail = useChatHistory(
    { limit: HISTORY_LIMIT, offset: tailOffset, ...sessionArg },
    { enabled: tailOffset > 0 },
  );
  // Until the tail lands the probe *is* the tail, because a conversation
  // shorter than one page has only one page.
  const history =
    tailOffset > 0 && historyTail.data !== undefined
      ? historyTail
      : historyProbe;

  /** Runs this client started, so a `task_status` frame can be reported. */
  const started = useRef(new Map<string, StartedRun>());
  /** `agent_id → { name, current_task_id }` — the only run mapping on the wire. */
  const agents = useRef(new Map<string, AgentRecord>());
  /**
   * `template id → display name`, the half of the confirmation card's copy
   * that outlives a reload (G10). A cache read for a window that has already
   * opened Settings → Agents, one small `GET /v1/agent-templates` otherwise.
   */
  const agentTemplates = useAgentTemplates();
  const templateNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const template of agentTemplates.data ?? [])
      names.set(template.id, template.name);
    return names;
  }, [agentTemplates.data]);
  /**
   * The last few `tool_executed` frames, for the card that has not been drawn
   * yet (G6). The broker releases the tool the moment the answer is posted, so
   * the outcome regularly beats this client's own `onSuccess`.
   */
  const toolRuns = useRef<ToolRun[]>([]);

  /**
   * The lane's confirmations, and nobody else's.
   *
   * `/v1/events` forwards every frame to every client, so a confirmation from
   * a scheduled skill, a connector or a wake turn used to block this composer
   * and its approval box — and an `entire_tool` answer from here would widen
   * that foreign run for the rest of its session. Three things make a frame
   * this view's, in the order they are trusted: it is this stream's own
   * (`stream_id`), it belongs to a run this lane started (`task_id`), or its
   * lane is this one. A `lane_key: null` frame is **kept**: `SandboxPolicy`
   * carries a lane only on the main-loop policy, so every confirmation raised
   * inside a workflow — this lane's own included — arrives with none, and
   * dropping those would leave the GUI's background runs unanswerable.
   *
   * `accepts` is called only from the socket listener `useChatStream`'s effect
   * registers, never while rendering, so it reads `laneKey` (declared below)
   * as the latest committed render has it.
   */
  const stream = useChatStream({
    accepts: (event, streamId) =>
      confirmationBelongsHere(event, {
        streamId,
        laneKey,
        startedHere: (taskId) => started.current.has(taskId),
      }),
  });
  const activeTasks = useTasks({ status: "active" });

  /** The lane this session is on — `null` until its first turn has a key. */
  const laneKey = history.data?.lane_key ?? stream.state.laneKey;

  /** A frame from another lane is another lane's business. */
  const foreignLane = (frameLane: string | null): boolean =>
    laneKey !== null && frameLane !== null && frameLane !== laneKey;

  const followupQueue = useFollowups(laneKey);
  const { mutateAsync: queueFollowup } = useQueueFollowup();
  const { mutate: cancelFollowupMutation, isPending: cancelPending } =
    useCancelFollowup();
  const [cancellingFollowupId, setCancellingFollowupId] = useState<
    number | null
  >(null);

  const model = useUiStore((s) => s.model);
  const steerTargetRunId = useUiStore((s) => s.steerTargetRunId);
  const composerMode = useUiStore((s) => s.composerMode);
  const clearSteerTarget = useUiStore((s) => s.clearSteerTarget);
  const showToast = useUiStore((s) => s.showToast);
  // §4.7 item 2: the project the turn belongs to, sent as `x-workspace-path`.
  // `null` (no project chosen) sends no header at all. It is read at submit,
  // so a send in flight keeps it. A chat turn or a queued follow-up sent
  // before the window knows which store the daemon serves takes a start
  // ticket (N-GUI-1): the chat keeps this routing when the store's saved
  // project comes back late. A refusal withdraws the ticket; a steer takes
  // none (it carries the run's own project).
  const projectPath = useProjectStore((s) => s.path);
  const noteChatStarted = useProjectStore((s) => s.noteChatStarted);
  const withdrawStart = useProjectStore((s) => s.withdrawStart);

  // An upload's bytes land in the project of the turn that will carry them
  // (D2): the resumed conversation's own when it has one, since R49 runs the
  // turn there (R6), else the window's — which is also where a resumed
  // conversation no turn has bound yet will be bound.
  const attachments = useComposerAttachments(
    selectedSessionId !== null && selectedWorkspaceId !== null
      ? selectedWorkspaceId
      : projectPath,
  );
  /** Stable (`useCallback(…, [])`), so the session reset can depend on it. */
  const clearAttachments = attachments.clear;

  // The one place the composer's text lives (N-GUI-2): above the view, so
  // a look at another view keeps what was half written.
  const draft = useDraft((s) => s.text);
  const setDraft = useDraft((s) => s.setText);
  const takeDraft = useDraft((s) => s.take);
  const restoreDraft = useDraft((s) => s.restoreIfUntouched);
  const recordSend = useDraft((s) => s.record);
  const clearLinesAt = useDraft((s) => s.clearLinesAt);
  const discardSendOp = useDraft((s) => s.discard);
  const noteConversation = useDraft((s) => s.noteConversation);
  const allSendOps = useDraft((s) => s.ops);
  const generation = useDraft((s) => s.gen);
  const shownConversation = useDraft((s) => s.shownConversation);
  /**
   * Whether this composer is still the one on screen: a send's answer can
   * arrive after the view was left (Astra, o (5)).
   */
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);
  const storeRoot = useStoreScope((s) => s.root);
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [reports, setReports] = useState<RunReportData[]>([]);
  const [artifacts, setArtifacts] = useState<WrittenArtifact[]>([]);
  /**
   * The resolution rows are the one piece of session-local state that outlives
   * this component (P2): the views are swapped, not stacked, so a click on a
   * `FILE WRITTEN` card — which opens the Library — used to take every
   * `Approved` / `Denied` / `Timed out` row on screen with it. They are still
   * cleared when the *conversation* changes, below.
   */
  const resolutions = useResolutions((s) => s.rows);
  const addResolution = useResolutions((s) => s.add);
  const noteToolRun = useResolutions((s) => s.noteToolRun);
  const clearResolutions = useResolutions((s) => s.clear);
  const [steers, setSteers] = useState<SteerEntry[]>([]);
  const [continuedFrom, setContinuedFrom] = useState<ContinuedFrom | null>(
    null,
  );
  /**
   * Each turn this view watched finish, by stream, with the stored row that
   * replaced it — what keeps "Notes used in this answer" (and the skipped-
   * attachment note) on the answer once history catches up and after the next
   * turn starts (`AnsweredTurn`). By stream, so an earlier answer with the
   * same text is never credited with this turn's notes: the entry moves to the
   * newest matching row as history catches up. Session-local, like
   * `continuedFrom`: cleared with the conversation, gone on a reload.
   */
  const [answered, setAnswered] = useState<Record<string, AnsweredTurn>>({});
  const [confirmationMeta, setConfirmationMeta] = useState<
    Record<string, ConfirmationMeta>
  >({});

  useServerEvent(AGENT_EVENTS, (event) => {
    if (event.type !== "agent_status") return;
    agents.current.set(event.agent_id, {
      name: event.name,
      taskId: event.current_task_id,
    });
  });

  /** Add one run report, once — the same run must not card twice. */
  const pushReport = useCallback((report: RunReportData) => {
    setReports((current) =>
      current.some((entry) => entry.taskId === report.taskId)
        ? current
        : [...current, report],
    );
  }, []);

  useServerEvent(RUN_EVENTS, (event) => {
    if (event.type === "workflow_started") {
      // The frame carries its lane and the socket carries every lane's, so a
      // run started by a scheduled skill or a connector is dropped here rather
      // than entering `started` — which is also what keeps its `task_status`
      // and `artifact_written` frames out of this transcript.
      if (foreignLane(event.lane_key)) return;
      started.current.set(event.task_id, {
        title: event.title,
        startedAt: event.ts,
      });
      return;
    }
    if (event.type !== "task_status") return;
    if (!isTerminalRunStatus(event.status)) return;

    // A finished run is not waiting on anything any more (G1). The daemon
    // announces a prompt that timed out or was answered elsewhere (T1), but a
    // frame can be missed, so this too retires a card the run has moved past —
    // before the `started` check below, because a card can outlive this
    // client's memory of who started the run.
    for (const [requestId, meta] of Object.entries(confirmationMeta)) {
      if (meta.taskId === event.task_id) stream.dismissConfirmation(requestId);
    }

    const origin = started.current.get(event.task_id);
    // Only report workflows this lane actually started — a foreign run's card
    // has no place in this lane.
    if (origin === undefined) return;
    started.current.delete(event.task_id);

    const title = event.title !== "" ? event.title : origin.title;
    pushReport({
      taskId: event.task_id,
      title: title === "" ? "Background workflow" : title,
      status: reportStatus(event.status),
      startedAt: origin.startedAt,
      endedAt: event.ts,
      summary: event.outcome_summary ?? event.result_summary,
      artifactCount: event.artifact_count ?? 0,
    });
  });

  /**
   * A run the daemon never got to finish (§5.6b).
   *
   * The boot sweep marks a run interrupted and announces it on
   * `session_changed{status: "interrupted", task_id}` — not on `task_status`,
   * which is why the `interrupted` card the report model has drawn since Phase
   * 7 was unreachable from this view. The reachable case is a daemon that
   * restarts under a window that stayed open: `started` still holds the run, so
   * the card lands in the conversation that launched it and nowhere else.
   */
  useServerEvent(SESSION_EVENTS, (event) => {
    if (event.type !== "session_changed") return;
    if (event.status !== "interrupted" || event.task_id === null) return;
    if (foreignLane(event.lane_key)) return;

    const origin = started.current.get(event.task_id);
    if (origin === undefined) return;
    started.current.delete(event.task_id);

    pushReport({
      taskId: event.task_id,
      title: origin.title === "" ? "Background workflow" : origin.title,
      status: "interrupted",
      startedAt: origin.startedAt,
      endedAt: event.ts,
      // The sweep reports no outcome — there is none — and the card's own copy
      // says what interrupted means.
      summary: null,
      artifactCount: 0,
    });
  });

  /**
   * A file an agent wrote, shown inline. Two frames belong to this lane: a
   * loose artifact (no run — the main loop wrote it for this conversation) and
   * one from a workflow this lane started. A foreign run's file belongs to that
   * run's lane, and lands in the Library either way.
   *
   * The run-linked half is exact now that `started` holds only this lane's
   * runs. The loose half cannot be: `ArtifactWritten` carries no `lane_key`
   * (`crates/openalpaca_api/src/events/mod.rs`), so a loose artifact written
   * for another lane's main loop is indistinguishable from one written for
   * this conversation, and it is shown. That is the honest side of the trade —
   * a file that exists, attributed a little too widely — and it closes the day
   * the frame carries a lane.
   */
  useServerEvent(ARTIFACT_EVENTS, (event) => {
    if (event.type !== "artifact_written") return;
    if (event.task_id !== null && !started.current.has(event.task_id)) return;
    // A daemon older than storage design Stage 2 sends neither field: its
    // frame is a by-product, which opens (the Rust side's serde defaults).
    const inProject = event.in_project === true;
    const openable = event.openable !== false;
    setArtifacts((current) =>
      current.some(
        (entry) =>
          entry.artifactId === event.artifact_id &&
          // A project file is always version 1, so a rewrite of it is told
          // apart by its stamp; a by-product by its version.
          (inProject ? entry.at === event.ts : entry.version === event.version),
      )
        ? current
        : [
            ...current,
            {
              artifactId: event.artifact_id,
              name: event.name,
              kind: event.kind,
              version: event.version,
              path: event.path,
              taskId: event.task_id,
              at: event.ts,
              inProject,
              openable,
            },
          ],
    );
  });

  useServerEvent(CONFIRM_EVENTS, (event) => {
    if (event.type !== "tool_confirmation_requested") return;
    setConfirmationMeta((current) =>
      current[event.request_id] !== undefined
        ? current
        : {
            ...current,
            [event.request_id]: {
              at: event.ts,
              agentId: event.agent_id,
              taskId: event.task_id,
            },
          },
    );
  });

  /**
   * The prompts a run is waiting on right now (S9), seeded into the same
   * session-level list the live frames feed.
   *
   * The frames are live-only — there is no replay — so a window that opened
   * after a prompt was raised showed no card at all and the run sat on it
   * until the 300 s timeout. That is every reload, every second window, and
   * every restart of this app while a background run is blocked. The snapshot
   * closes it on load, and on reconnect: a resync invalidates the whole cache,
   * so this query is re-read the moment the socket comes back.
   *
   * A prompt this window has already seen is skipped — `confirmationMeta` is
   * the record of that, and it survives a card being retired (G1), so a
   * dismissed card is not resurrected by the next poll. So is one the daemon
   * has said is over (`lib/confirmations-over`), which outlives this view and
   * the conversation: a read that left before the answer may land after it.
   *
   * Only a read made during **this** mount seeds anything (G1, Round G). The
   * views are swapped, not stacked, so this hook — and `confirmationMeta`
   * with it — is new every time chat is opened, while the query's cache is
   * the app's: a list read before the trip, when a prompt was still pending,
   * used to draw its card again over its own `Approved` row, and the click
   * then went to a prompt the daemon no longer held. The query reads on every
   * mount, and until that read lands there is no snapshot here at all.
   *
   * A read that **failed** is carried out as `confirmationsError` rather than
   * swallowed (V9): the view says so where it says a failed history, because
   * a snapshot nobody could read looks from here exactly like a snapshot with
   * nothing in it. The live frames are untouched by it.
   */
  const pendingConfirmations = usePendingConfirmations(stream.blocked);
  const [mountedAtMs] = useState(() => Date.now());
  const snapshotAtMs = pendingConfirmations.dataUpdatedAt;
  // `>=`: a localhost read can land within the millisecond of the mount. Not
  // `isFetchedAfterMount`, which is true after a *failed* read too — and then
  // the data is still the pre-mount list.
  const pendingRows =
    snapshotAtMs >= mountedAtMs ? pendingConfirmations.data : undefined;
  /** For `answer`, a handler: the effects below read through effect events. */
  const confirmationMetaRef = useRef(confirmationMeta);
  confirmationMetaRef.current = confirmationMeta;
  const adoptConfirmation = stream.adoptConfirmation;
  /** The cards on screen right now, for the handlers that retire them. */
  const shownConfirmations = stream.state.pendingConfirmations;
  const dismissConfirmation = stream.dismissConfirmation;
  /*
   * What the two settling effects below read as the latest committed render
   * has it, without listing it: they run at the moments their own deps name,
   * as they always have.
   */
  const cardsOnScreen = useEffectEvent(() => shownConfirmations);
  const metaFor = useEffectEvent(
    (requestId: string): ConfirmationMeta | undefined =>
      confirmationMeta[requestId],
  );
  const seedsHere = useEffectEvent(
    (row: PendingConfirmation): boolean =>
      confirmationMeta[row.request_id] === undefined &&
      !isConfirmationOver(row.request_id) &&
      confirmationBelongsHere(row, {
        streamId: null,
        laneKey,
        startedHere: (taskId) => started.current.has(taskId),
      }),
  );

  /**
   * When this hook first *saw* each card, on its own clock (R2).
   *
   * Off the rendered list, so it does not depend on which transport drew the
   * card: the SSE frame carries no `agent_id` and no `task_id`, so it is the
   * WebSocket twin that fills `confirmationMeta` — and a twin that is late or
   * lost used to leave the card with no sighting at all, which the
   * snapshot-absence signal below read as "old enough to settle". A card with
   * nothing on record is treated as just-seen, never as old.
   *
   * A request id is never reused, so entries are only cleared with the rest of
   * the conversation's session-local state.
   */
  const firstSeenAtMs = useRef(new Map<string, number>());
  const noteFirstSeen = useCallback((requestId: string): number => {
    const seen = firstSeenAtMs.current.get(requestId);
    if (seen !== undefined) return seen;
    const now = Date.now();
    firstSeenAtMs.current.set(requestId, now);
    return now;
  }, []);
  useEffect(() => {
    for (const card of shownConfirmations) noteFirstSeen(card.request_id);
  }, [shownConfirmations, noteFirstSeen]);

  useEffect(() => {
    if (pendingRows === undefined) return;
    const fresh = pendingRows.filter((row) => seedsHere(row));

    // The other direction, and the one that unpauses the composer (T1): a
    // card whose id is no longer in the snapshot is one nobody can answer any
    // more. The daemon does publish a resolution now, but a modal state must
    // never rest on a single signal — a dropped frame, a socket that was down,
    // or an answer given from the CLI all land here instead.
    const stillPending = new Set(pendingRows.map((row) => row.request_id));
    for (const card of cardsOnScreen()) {
      if (stillPending.has(card.request_id)) continue;
      // A prompt raised while this GET was in flight is legitimately missing
      // from its answer; only an absence older than the round trip is
      // evidence. The sighting is this hook's own and covers every transport,
      // so a card whose `confirmationMeta` never arrived is protected rather
      // than settled on the spot (R2).
      if (
        noteFirstSeen(card.request_id) >
        snapshotAtMs - SNAPSHOT_SETTLE_GRACE_MS
      )
        continue;
      dismissConfirmation(card.request_id);
    }

    if (fresh.length === 0) return;

    for (const row of fresh) {
      // No `stream_id`: the snapshot's rows carry none, and a card with no
      // stream on it is one the turn-ended signal leaves alone (R1).
      adoptConfirmation({
        request_id: row.request_id,
        tool_name: row.tool_name,
        tool_arguments: row.tool_arguments,
        preview: row.preview ?? null,
        per_call: row.per_call === true,
      });
    }
    setConfirmationMeta((current) => {
      const next = { ...current };
      for (const row of fresh) {
        if (next[row.request_id] !== undefined) continue;
        next[row.request_id] = {
          // The daemon's own clock, so a card seeded after a reload sorts
          // where the prompt actually happened rather than at "now".
          at: row.raised_at,
          agentId: row.agent_id,
          taskId: row.task_id,
        };
      }
      return next;
    });
  }, [
    pendingRows,
    snapshotAtMs,
    laneKey,
    adoptConfirmation,
    dismissConfirmation,
    noteFirstSeen,
  ]);

  /**
   * The daemon's own word that a prompt is over (T1).
   *
   * `tool_confirmation_resolved` is the twin of the frame that raised the card
   * and it is sent for every way the wait ends — the answer this window
   * posted, an answer posted somewhere else, the 300 s timeout, a withdrawal.
   * Only the timeout leaves a mark: this client's own answer already writes
   * the richer row (with the tool's duration) from the POST's own success, and
   * overwriting it here would undo G6.
   */
  useServerEvent(CONFIRM_RESOLVED_EVENTS, (event) => {
    if (event.type !== "tool_confirmation_resolved") return;
    const shown = shownConfirmations.find(
      (card) => card.request_id === event.request_id,
    );
    // Not ours: the socket carries every lane's frames, and dismissing a card
    // this window never drew is a no-op we should not dress up as one.
    if (shown === undefined) return;

    dismissConfirmation(event.request_id);
    if (event.outcome !== "timed_out") return;
    addResolution({
      requestId: event.request_id,
      resolution: "timed_out",
      note: timedOutResolutionNote(shown.tool_name),
      at: event.ts,
      // Straight off the frame that ended it — the same pair the card was
      // raised with. Nothing upgrades a timed-out row (the tool did not run),
      // but the row says who it belonged to all the same.
      agentId: event.agent_id,
      taskId: event.task_id,
    });
  });

  /**
   * The turn that raised it is over (T1) — the third signal.
   *
   * A main-loop tool call *blocks the loop*: the turn cannot reach `done`
   * while the daemon is still waiting on its prompt. So a main-loop card still
   * on screen when the daemon sends the turn's terminal frame is a card the
   * daemon has already stopped waiting on, whatever became of the resolution
   * frame. A workflow's prompt is the opposite — it routinely arrives after
   * the turn that started the workflow finished (G1) — so a card carrying a
   * `task_id` is left alone here and retired by its run's own `task_status`.
   *
   * **This turn's own prompts, and nobody else's** (R1). The `{owner}:gui`
   * lane is shared — a CLI turn or a second window runs its own main loop on
   * it (owner decision T18) — and its prompts arrive here with `task_id: null`
   * exactly like this turn's. The argument above is about *one* loop being
   * blocked, so it licenses retiring only the cards that loop raised: the
   * stream is what says which, and a card whose stream is unknown (the
   * snapshot carries none) is left to the other two signals. Retiring a live
   * one would be worse than the bug this signal exists for, because
   * `confirmationMeta` keeps a retired card from ever being re-adopted.
   *
   * Only a terminal frame the **daemon** sent counts. A transport error is
   * this client losing the socket, not the turn ending, and the daemon may
   * still be waiting for the answer.
   */
  const daemonEndedTurn =
    stream.state.phase === "done" ||
    (stream.state.phase === "error" && stream.state.error?.transport === false);
  const streamId = stream.state.streamId;
  /**
   * Design 11 §5: each answered turn says what it continued from — the
   * previous conversation for a new conversation's first turns, `null`
   * after — and the chat view's line follows the latest. Adjusted while
   * rendering: a new `done` sets it, and it stays through the next turn until
   * that turn's `done` (or the conversation's switch) replaces it.
   */
  const doneResult = stream.state.phase === "done" ? stream.state.result : null;
  const [seenDone, setSeenDone] = useState(doneResult);
  if (doneResult !== seenDone) {
    setSeenDone(doneResult);
    if (doneResult !== null)
      setContinuedFrom(doneResult.continued_from ?? null);
  }

  const replacedBy =
    persistedLiveTurn(stream.state, history.data?.messages ?? [])?.id ?? null;
  useEffect(() => {
    if (doneResult === null || streamId === null || replacedBy === null) return;
    setAnswered((current) =>
      current[streamId]?.messageId === replacedBy
        ? current
        : {
            ...current,
            [streamId]: { messageId: replacedBy, done: doneResult },
          },
    );
  }, [doneResult, streamId, replacedBy]);

  useEffect(() => {
    if (!daemonEndedTurn || streamId === null) return;
    for (const card of cardsOnScreen()) {
      if ((card.stream_id ?? null) !== streamId) continue;
      const meta = metaFor(card.request_id);
      if (meta !== undefined && meta.taskId !== null) continue;
      dismissConfirmation(card.request_id);
    }
  }, [daemonEndedTurn, streamId, dismissConfirmation]);

  useServerEvent(TOOL_EVENTS, (event) => {
    if (event.type !== "tool_executed") return;
    // Remembered whether or not a card is waiting for it: the card may not
    // exist yet, and when it is made it looks back here (G6). Bounded — this
    // is a settling window, not a log.
    toolRuns.current = [
      ...toolRuns.current.slice(-19),
      {
        toolName: event.tool_name,
        success: event.success,
        duration: formatDurationMs(event.duration_ms),
        timedOut: event.reason === "timeout",
        atMs: Date.now(),
        // Who ran it, and in which run — the pair a card can be matched on
        // (F5). This subscriber is unfiltered on purpose: the frame may be
        // for a card that does not exist yet, and the match happens where the
        // card is, not here.
        agentId: event.agent_id,
        taskId: event.task_id,
      },
    ];
    noteToolRun(
      event.tool_name,
      { agentId: event.agent_id, taskId: event.task_id },
      executedResolutionNote(
        event.tool_name,
        event.success,
        formatDurationMs(event.duration_ms),
        event.reason === "timeout",
      ),
    );
  });

  const activeRuns: ActiveRun[] = useMemo(
    () =>
      (activeTasks.data ?? []).map((task) => ({
        id: task.id,
        title: task.title,
        status: toUiStatus(task.status),
      })),
    [activeTasks.data],
  );

  const steerRun = useMemo(
    () => activeRuns.find((run) => run.id === steerTargetRunId) ?? null,
    [activeRuns, steerTargetRunId],
  );

  const steer =
    steerTargetRunId === null
      ? null
      : {
          mode: composerMode,
          label: shortTitle(steerRun?.title ?? steerTargetRunId),
        };

  const confirmations: ConfirmationEntry[] = useMemo(
    () =>
      stream.state.pendingConfirmations.map((request) => {
        const meta = confirmationMeta[request.request_id];
        const agentId = meta?.agentId ?? null;
        return {
          requestId: request.request_id,
          toolName: request.tool_name,
          toolArguments: request.tool_arguments,
          preview: request.preview ?? null,
          perCall: request.per_call === true,
          agentName:
            agentId === null
              ? null
              : agentDisplayName(
                  agentId,
                  templateNames,
                  agents.current.get(agentId)?.name,
                ),
          at: meta?.at ?? new Date().toISOString(),
        };
      }),
    [stream.state.pendingConfirmations, confirmationMeta, templateNames],
  );

  const firstConfirmation = confirmations[0] ?? null;
  const pendingHidden = useMemo(
    () =>
      firstConfirmation === null
        ? 0
        : escapeConfirmation(firstConfirmation).hidden,
    [firstConfirmation],
  );

  /**
   * The run the daemon is blocked on.
   *
   * The frame says so directly — `task_id` — and that is the answer whenever
   * it is there: it is the daemon's own, it cannot be stale, and it is right
   * for a subagent whose `agent_status` has not arrived. The
   * `agent_id → current_task_id` map is the fallback for the frames that carry
   * no run, and `null` rather than a guess when neither answers.
   */
  const blockedRunId = useMemo(() => {
    if (firstConfirmation === null) return null;
    const meta = confirmationMeta[firstConfirmation.requestId];
    if (meta === undefined) return null;
    if (meta.taskId !== null) return meta.taskId;
    if (meta.agentId === null) return null;
    return agents.current.get(meta.agentId)?.taskId ?? null;
  }, [firstConfirmation, confirmationMeta]);

  /**
   * Everything session-local goes when the conversation does.
   *
   * One `useChatSession` instance spans every conversation — `ViewBoundary`
   * resets on the *view*, not the session — so the run reports, artifact and
   * steer cards, resolutions and the finished SSE turn used to follow the user
   * out of one conversation and into the next, where they rendered under a
   * transcript they had nothing to do with. The transient half self-healed on
   * the next send; the cards never did.
   *
   * The trigger is the conversation the daemon *reported* (`session_id` on the
   * history it answered), not the sidebar's pin: an unpinned window is on
   * whatever the lane's active session is, and R48 can replace that under it.
   *
   * A change while a turn is in flight is that turn's own doing — R48 archives
   * and reopens mid-turn — so the id is adopted and nothing is cleared;
   * clearing would close the `EventSource` the user is watching.
   *
   * The composer's attachment chips go with them (F6). A file picked in one
   * conversation was still on screen in the next and rode its first message:
   * the daemon scopes a file asset by owner alone, so it accepted it without
   * comment and the turn was persisted carrying it. An upload still in flight
   * at that moment lands as a no-op — `clear()` empties the list its `.then`
   * maps over — so nothing resurfaces afterwards. The `names` map is left
   * alone on purpose: the skipped-attachments note is read from it *after* a
   * send, and it is right for it to outlive the chips.
   *
   * The draft *text* is deliberately not cleared here. It is window-level in
   * this build — nothing else clears it on a switch either — and making the
   * composer conversation-scoped is a decision about per-conversation drafts,
   * not a fix (PR #31 review, finding 6).
   */
  const shownSession = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (history.data === undefined) return;
    const reported = history.data.session_id;
    if (shownSession.current === undefined) {
      shownSession.current = reported;
      return;
    }
    if (shownSession.current === reported) return;
    const previous = shownSession.current;
    shownSession.current = reported;
    if (stream.active) return;
    // `null → id` is a lane's first conversation acquiring an identity, not a
    // switch away from one: the turn that just ran is *in* that conversation,
    // and its cards belong under it.
    if (previous === null) return;

    setPending(null);
    setReports([]);
    setArtifacts([]);
    clearResolutions();
    setSteers([]);
    setContinuedFrom(null);
    setAnswered({});
    clearAttachments();
    setConfirmationMeta({});
    firstSeenAtMs.current.clear();
    started.current.clear();
    stream.reset();
  }, [
    history.data,
    stream.active,
    stream.reset,
    clearResolutions,
    clearAttachments,
  ]);

  const items = useMemo(
    () =>
      buildTranscript({
        history: history.data?.messages ?? [],
        reports,
        artifacts,
        confirmations,
        resolutions,
        steers,
        stream: stream.state,
        pending,
        steerLabel: steerRun === null ? undefined : shortTitle(steerRun.title),
        attachmentNames: attachments.names,
        answered: Object.values(answered),
      }),
    [
      history.data,
      reports,
      artifacts,
      confirmations,
      resolutions,
      steers,
      stream.state,
      pending,
      steerRun,
      attachments.names,
      answered,
    ],
  );

  // The conversation the daemon reports is where an unpinned box is (N-GUI-2).
  useEffect(() => {
    if (history.data !== undefined) noteConversation(history.data.session_id);
  }, [history.data, noteConversation]);

  const sendOps = useMemo(() => {
    const here = {
      gen: generation,
      root: storeRoot,
      conv: selectedSessionId ?? shownConversation,
    };
    return allSendOps.filter((op) => showsAt(op.origin, here));
  }, [allSendOps, generation, storeRoot, selectedSessionId, shownConversation]);

  const send = useCallback(() => {
    const text = draft.trim();
    if (text === "" || sending) return;
    // An upload still in flight has no `file_id`, so sending now would drop a
    // file the user attached. The composer disables Send for the same reason;
    // this is the guard for every other way in (⏎, the palette).
    if (attachments.uploading) return;

    if (steerTargetRunId !== null && composerMode === "queue") {
      // A follow-up is parked on the *lane*, not on the run: the daemon claims
      // it when whatever is running finishes, so — unlike a steer — the target
      // run need not still be listening. `source_task_id` is what records
      // which run it was queued behind.
      if (laneKey === null) {
        // Nothing to park it on: a conversation with no turn yet has no lane.
        showToast(
          "This conversation has no lane yet — send a message first, then queue a follow-up.",
        );
        return;
      }
      const label = steer?.label ?? shortTitle(steerTargetRunId);
      const targetId = steerTargetRunId;
      const ticket = noteChatStarted();
      setSendError(null);
      setSending(true);
      setDraft("");
      void queueFollowup({
        laneKey,
        content: text,
        sourceTaskId: targetId,
        // The picker's project, like a chat turn: the user is queueing work
        // *now*, from here, and that is the project it should re-enter in.
        ...(projectPath === null ? {} : { workspacePath: projectPath }),
      })
        .then(() => {
          setSteers((current) => [
            ...current,
            {
              id: `${targetId}-q${current.length}-${Date.now()}`,
              text,
              mode: "queue",
              label,
              at: new Date().toISOString(),
            },
          ]);
          clearSteerTarget();
        })
        .catch((error: unknown) => {
          // Never silent: each refusal gets its own sentence, and the text goes
          // back in the composer so a rejected queue does not cost the user
          // their message.
          withdrawStart(ticket);
          const message = followupErrorMessage(error);
          setSendError(message);
          showToast(message);
          setDraft(text);
        })
        .finally(() => setSending(false));
      return;
    }

    if (steerTargetRunId !== null && composerMode === "steer") {
      // A steer is a control action on a run, not a chat turn: it goes to that
      // run's own route and never down the stream. The row it leaves in the
      // transcript is therefore session-local — the daemon stores no message
      // for it — and it is only added once the queue has actually taken it.
      const label = steer?.label ?? shortTitle(steerTargetRunId);
      const targetId = steerTargetRunId;
      // No `workspace_path`: the daemon defaults it to the *run's* own
      // `workspace_id`, which is the project this message belongs to. The
      // picker says where the user is now, and a steer that outlives its
      // workflow re-enters as an `unprocessed_steering` follow-up — filed
      // under the picker's project, it would land in the wrong one.
      const onScreen = steerRun !== null;
      setSendError(null);
      setSending(true);
      setDraft("");
      void steerTask(targetId, text)
        .then(() => {
          setSteers((current) => [
            ...current,
            {
              id: `${targetId}-${current.length}-${Date.now()}`,
              text,
              mode: "steer",
              label,
              at: new Date().toISOString(),
            },
          ]);
          clearSteerTarget();
        })
        .catch((error: unknown) => {
          // Never silent, and never a shrug: each refusal code has its own
          // sentence, and the text goes back in the composer so a full queue
          // or a finished run does not cost the user their message. Whether
          // the run is still on screen is the client's to know — it decides
          // which of the two `NOT_FOUND` readings is honest.
          const message = steerErrorMessage(error, onScreen);
          setSendError(message);
          showToast(message);
          setDraft(text);
        })
        .finally(() => setSending(false));
      return;
    }

    // The chips the daemon actually holds leave the box at the press (Astra,
    // n): the send owns them now, and only a refusal or a proven non-send
    // at an untouched box gives them back. A chip whose upload failed was
    // never going to travel; it stays, and goes when the turn is accepted.
    const sentChips = attachments.take();
    const refs: AttachmentRef[] = sentChips.flatMap((chip) =>
      chip.fileId === null ? [] : [{ file_id: chip.fileId }],
    );
    const failedKeys = attachments.items
      .filter((chip) => chip.state === "failed")
      .map((chip) => chip.key);
    const ticket = noteChatStarted();
    const origin = currentOrigin();
    clearLinesAt(origin);
    let fetched = false;
    let accepted = false;

    setSendError(null);
    setSending(true);
    const postClearRev = takeDraft();
    setPending({
      text,
      sent: text,
      at: new Date().toISOString(),
      // A chat turn is never a steer any more — that path returned above.
      steer: null,
      // T5: the same files, drawn as files, from the moment the turn is sent
      // — the stored row's own links replace them when history catches up.
      // The name and the type are the upload's answer, which is why the card
      // issues no metadata request for it; the type gives it the Library's
      // badge meanwhile (G3a).
      attachments: refs.map((ref) => ({
        fileId: ref.file_id,
        filename: attachments.names[ref.file_id] ?? null,
        mimeType: attachments.mimeTypes[ref.file_id] ?? null,
        kind: null,
      })),
    });

    void stream
      .send(
        {
          content: text,
          ...(refs.length === 0 ? {} : { attachments: refs }),
          ...(model === null ? {} : { model }),
          ...workspaceOption(projectPath),
          // A resumed conversation is addressed by id, and R49 then makes its
          // project govern this turn instead of the header above. Nothing is
          // sent while the sidebar has nothing pinned, which is what leaves R48
          // free to open a new conversation on a project change.
          ...(selectedSessionId === null
            ? {}
            : { sessionId: selectedSessionId }),
        },
        {
          onFetch: () => {
            fetched = true;
          },
          onAccepted: () => {
            accepted = true;
          },
        },
      )
      .then(() => {
        // Accepted: the failed chips that were in the box go, as before; a
        // chip added since stays.
        attachments.removeKeys(failedKeys);
      })
      .catch((error: unknown) => {
        // N-GUI-2's dispatch boundary: only proof says "refused" or "not
        // sent"; a send that may have reached the daemon is "unknown" and is
        // never put back in the box. Everything below writes to the window's
        // store, so it holds when this view has been left meanwhile.
        const failure = classifySendFailure({ fetched, accepted, error });
        if (failure === "refused" || failure === "not_sent") {
          // Only a turn the daemon never took gives its start back.
          withdrawStart(ticket);
        }
        if (accepted) attachments.removeKeys(failedKeys);
        else setPending(null);
        const names = sentChips.map((chip) => chip.name);

        if (failure === "accepted_reply_failed") {
          // The turn is the daemon's: its row stays, and nothing is kept as
          // unsent (Astra, j and o).
          recordSend({
            origin,
            failure,
            line: ACCEPTED_REPLY_FAILED,
            text: "",
            files: [],
          });
          return;
        }
        if (failure === "unknown") {
          recordSend({
            origin,
            failure,
            line: SEND_STATUS_UNKNOWN,
            text,
            files: names,
          });
          return;
        }

        // Refused, or never sent: the text goes back only into the box it
        // left, untouched since; otherwise it is kept read-only at its origin.
        // Out of view (Astra, o (5)) only a confirmed refusal at a verified
        // store puts it back; a send that never left stays read-only there.
        const inView = onScreen.current;
        const refilled =
          canRefill(origin, currentOrigin()) &&
          (inView || (failure === "refused" && origin.root !== null)) &&
          restoreDraft(text, postClearRev);
        const chipsBack =
          refilled &&
          !isAttachmentRefusal(error) &&
          attachments.restore(sentChips);
        recordSend({
          origin,
          failure,
          // A refused *session* is its own fact — archived elsewhere, or on
          // another lane — and reads nothing like a transport failure.
          line:
            error instanceof ApiError &&
            (error.code ?? "").startsWith("SESSION")
              ? sessionErrorMessage(error)
              : error instanceof Error
                ? error.message
                : "Could not reach the daemon",
          text: refilled ? "" : text,
          files: chipsBack ? [] : names,
        });
      })
      .finally(() => setSending(false));
  }, [
    draft,
    sending,
    steerTargetRunId,
    composerMode,
    showToast,
    steer,
    steerRun,
    stream,
    model,
    projectPath,
    selectedSessionId,
    laneKey,
    queueFollowup,
    clearSteerTarget,
    attachments,
    noteChatStarted,
    withdrawStart,
    takeDraft,
    restoreDraft,
    recordSend,
    clearLinesAt,
  ]);

  /**
   * Take one item back out of the lane's queue.
   *
   * The daemon's cancel is a compare-and-swap against its own autostart, so
   * `409 FOLLOWUP_NOT_QUEUED` is a real answer and not a retryable failure: the
   * item is running now. It gets its own sentence rather than a generic
   * failure toast, and the list refetches either way (`useCancelFollowup`
   * invalidates on settle), so the row leaves the strip in both outcomes.
   */
  const cancelFollowup = useCallback(
    (followupId: number) => {
      if (laneKey === null || cancelPending) return;
      setCancellingFollowupId(followupId);
      cancelFollowupMutation(
        { laneKey, followupId },
        {
          onError: (error: Error) => showToast(followupErrorMessage(error)),
          onSettled: () => setCancellingFollowupId(null),
        },
      );
    },
    [laneKey, cancelPending, cancelFollowupMutation, showToast],
  );

  // The mutation object is a fresh identity every render, but its `mutate` is
  // one function for the life of the hook (TanStack Query's own
  // `useCallback`), so `approve`/`deny` stay stable on it; the window's Escape
  // reaches `denyRequest`, which changes with the head it is bound to.
  const respond = stream.respond.mutate;
  /**
   * An answer is in flight (G1, Round G). The buttons are disabled on
   * `answering`, but Escape reaches `denyRequest` from the window's key
   * ladder, Enter reaches `approve` through the focused Approve, whose
   * `disabled` may lag a commit, and a second keypress can land before the
   * re-render that would carry `answering` there — so the gate is here, set
   * synchronously, on the one path every surface goes through. Two Enters
   * used to post the same answer twice and draw the daemon's 404 for the
   * second.
   */
  const answeringRef = useRef(false);

  const answer = useCallback(
    (
      resolution: Exclude<Resolution, "timed_out" | "not_waiting">,
      scope?: ApprovalScope,
      onAccepted?: () => void,
    ) => {
      const target = firstConfirmation;
      if (target === null || answeringRef.current) return;
      answeringRef.current = true;
      // When the answer went out — the earliest a `tool_executed` for it can
      // be this one's (G6).
      const answeredAtMs = Date.now();
      // Who it was raised for (F5). `confirmationMeta` is filled by the WS
      // twin of the frame that drew the card; a card whose twin has not
      // landed leaves the row unowned, and an unowned row is never upgraded.
      const meta = confirmationMetaRef.current[target.requestId];
      const owner: ToolOwner = {
        agentId: meta?.agentId ?? null,
        taskId: meta?.taskId ?? null,
      };

      respond(
        {
          requestId: target.requestId,
          approved: resolution === "approved",
          ...(scope === undefined ? {} : { approvalScope: scope }),
        },
        {
          onSuccess: () => {
            onAccepted?.();
            addResolution({
              requestId: target.requestId,
              resolution,
              // The tool may already have run and reported: the daemon
              // releases it as soon as the answer lands, and that frame
              // routinely arrives before this callback does.
              note: resolutionNote(
                resolution,
                target.toolName,
                settlingRun(
                  toolRuns.current,
                  target.toolName,
                  answeredAtMs,
                  owner,
                ),
              ),
              at: new Date().toISOString(),
              ...owner,
            });
          },
          onError: (error: Error) => {
            if (!isNoLongerPending(error)) {
              showToast(error.message);
              return;
            }
            // The daemon held no such prompt (G1, Round G): the card is gone
            // (`useChatStream` retired it and re-reads the list) and this row
            // says why in the person's terms — never `Approved`/`Denied`,
            // because nothing was answered. A prompt that already has a row
            // keeps it: the store records one resolution per request.
            addResolution({
              requestId: target.requestId,
              resolution: "not_waiting",
              note: notWaitingResolutionNote(target.toolName),
              at: new Date().toISOString(),
              ...owner,
            });
          },
          onSettled: () => {
            answeringRef.current = false;
          },
        },
      );
    },
    [firstConfirmation, respond, showToast, addResolution],
  );

  const approve = useCallback(() => answer("approved"), [answer]);
  const deny = useCallback(() => answer("denied"), [answer]);

  /**
   * The oldest pending request as last committed — written in the commit
   * that draws its box, never during render — so a deny captured for an
   * older head can be refused (Astra's decision of 2026-12-01). A LAYOUT
   * effect, not a passive one: a passive write could still name the old
   * head after the new box is painted and focused.
   */
  const headIdRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    headIdRef.current = firstConfirmation?.requestId ?? null;
  }, [firstConfirmation]);

  /**
   * The window's Escape: deny `requestId` only while it is still the oldest
   * pending request — the one this closure's render drew AND the one last
   * committed. A head that changed after the keypress was read denies
   * nothing, to either request.
   */
  const denyRequest = useCallback(
    (requestId: string) => {
      if (firstConfirmation?.requestId !== requestId) return;
      if (headIdRef.current !== requestId) return;
      answer("denied");
    },
    [answer, firstConfirmation],
  );
  const alwaysAllow = useCallback(() => {
    // A per-call card has no *Always allow* (design 09 §4.2): the daemon
    // would ignore the scope, and a toast saying otherwise would be a lie.
    if (firstConfirmation?.perCall === true) return;
    const toolName = firstConfirmation?.toolName ?? null;
    // §4.4's own copy — the daemon now caches `EntireTool` for the rest of
    // the session, so this is no longer a polite lie. Said only once the
    // daemon took the answer: a prompt it no longer held added nothing to
    // any allowlist (G1, Round G).
    // The name as the card showed it; a toast is a string, so the escapes
    // are the plain-text `<U+XXXX>` form.
    answer("approved", "entire_tool", () => {
      if (toolName === null) return;
      showToast(
        `${escapeHiddenLine(toolName).text} added to the allowlist — it won't ask again`,
      );
    });
  }, [answer, firstConfirmation, showToast]);

  return {
    items,
    // Both calls are the transcript: the probe is the only one on a short
    // conversation, and on a long one the tail is what is rendered.
    historyLoading:
      historyProbe.isLoading || (tailOffset > 0 && historyTail.isLoading),
    historyError: historyProbe.error ?? historyTail.error,
    laneKey,
    sessionId: history.data?.session_id ?? null,

    draft,
    setDraft,
    send,
    sending,
    sendError,
    sendOps,
    discardSendOp,

    attachments: attachments.items,
    attachmentError: attachments.error,
    attachFiles: attachments.add,
    removeAttachment: attachments.remove,

    blocked: stream.blocked,
    pendingToolName: firstConfirmation?.toolName ?? null,
    pendingHidden,
    pendingCount: confirmations.length,
    pendingPerCall: firstConfirmation?.perCall ?? false,
    blockedRunId,
    pendingRequestId: firstConfirmation?.requestId ?? null,
    answering: stream.respond.isPending,
    approve,
    deny,
    denyRequest,
    alwaysAllow,

    confirmationsError: pendingConfirmations.error,

    activeRuns,
    steer,

    continuedFrom,

    followups: followupQueue.data ?? [],
    followupsError: followupQueue.error,
    cancelFollowup,
    cancellingFollowupId,
  };
}
