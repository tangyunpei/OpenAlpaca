/**
 * The chat view (DESIGN_SPEC §2.2, §5.1).
 *
 * Layout, exactly as §2.2 draws it: a 46px header, a scrolling transcript
 * whose inner column is 720px (780 when dense), the composer, and — only when
 * `workOpen || panelArt` — a 7px resizer and the aside.
 *
 * To the left of all of that sits the conversation column (§5.7), which the
 * design does not draw: it is a resizable, collapsible pane like the app's
 * other three (`chatSessionsW`), because a fourth *fixed* column would put the
 * transcript below the width `AppShell`'s minimum window budgets for it.
 * Collapsed, the header carries the way back, the same shape the aside uses.
 *
 * The aside is **one slot with two modes** (§8.4): the Work pane when
 * `panelArt === null`, the file panel otherwise. They are never both rendered.
 * In the work mode the conversation's Working state card (design 11 §5) sits
 * above the Work pane.
 * `‹ Work` restores the pane, `›` collapses the aside, and with the aside
 * fully closed the header grows the design's own re-entry path, the
 * `RunningNowPill`.
 *
 * Density affects exactly three things (§8.3); two of them are here — the
 * transcript's max width and the message gap. The third lives in the run card.
 *
 * While a tool confirmation is pending the composer's blocked bar sits in one
 * keyed container, the approval box (§3.16, N-GUI-3), which takes the keyboard
 * focus for each new head request — never Approve itself. The rule that moves
 * it is `useApprovalBoxFocus` below.
 */

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";

import {
  Composer,
  DensityToggle,
  FollowupQueue,
  RunningNowPill,
  SessionSidebar,
  formatHeaderDate,
} from "@/components/chat";
import { chatPaneFit, Resizer } from "@/components/shell";
import { PaneHeader } from "@/components/ui";
import { useDaemonStatus } from "@/hooks/useConnection";
import { useModels } from "@/hooks/useSettings";
import {
  MODEL_SCOPE_NOTE,
  useOrchestratorConfig,
} from "@/hooks/useOrchestrator";
import { formatSpend } from "@/hooks/useUsage";
import { usePublishConfirmation } from "@/stores/confirmation";
import { useProjectStore } from "@/stores/project";
import { useStoreScope } from "@/stores/store-scope";
import {
  selectPanelOn,
  selectShowAside,
  selectTranscriptMaxWidth,
  selectWorkClosed,
  useUiStore,
  type View,
} from "@/stores/ui";

import { decideChatModel, modelReplacedToast } from "./chat-model";
import { ContinuingFromLine } from "./ContinuingFromLine";
import { FilePanelSlot } from "./FilePanelSlot";
import { firstRunState } from "./first-run";
import { FirstRunCard } from "./FirstRunCard";
import { Transcript } from "./Transcript";
import { SendOutcomeEntries } from "./SendOutcomeEntries";
import { useChatSession } from "./useChatSession";
import { useSessionSidebar } from "./useSessionSidebar";
import { WorkingStateCard } from "./WorkingStateCard";
import { renderDefaultWorkPane, type WorkPaneRenderer } from "./WorkPaneSlot";

/**
 * A field the user is typing into (moved verbatim from `useGlobalKeys`, whose
 * Enter rung was its only reader): the approval box's move waits while one
 * holds the focus, and only one is given its focus back when the palette
 * closes.
 */
function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

/** Nothing in particular holds the focus: the page, or a control now gone. */
function isNeutral(element: Element | null): boolean {
  return (
    element === null ||
    element === document.body ||
    element === document.documentElement ||
    !element.isConnected
  );
}

/** What held the focus, and the view shown, when the palette opened. */
interface PaletteRecord {
  opener: Element | null;
  view: View;
}

/**
 * The approval box's focus rule (N-GUI-3): Astra's decisions of 2026-12-01
 * under the owner's delegation, built as the transition table of the entry's
 * specification. Each branch names its row.
 *
 * - ARRIVAL (A1-A6): when a new request becomes the oldest pending one, its
 *   box takes the focus — never Approve — unless the palette is open or a
 *   field holds the focus (the move then waits), or the person focused
 *   another control on purpose (left alone).
 * - RE-CHECK (R0-R6): a waiting move is decided again when the focus moves
 *   (`focusin`; a `focusout` to the page) or the field it waited on is gone
 *   (a `MutationObserver`); a composition's end is no re-check point.
 * - CLOSE (C0-C5): only while a request waits, closing the palette gives the
 *   field it was opened from its focus back, else the current request's box —
 *   once the closing key is released, with no timer.
 *
 * Everything deferred lives in this hook's refs; nothing is stored anywhere
 * else.
 */
function useApprovalBoxFocus(
  headId: string | null,
): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement | null>(null);
  /** The head whose focus move is deferred. */
  const waiting = useRef<string | null>(null);
  /** The field that held the focus when the wait was last confirmed. */
  const held = useRef<Element | null>(null);
  /** One observer, created on first use: "prior control gone". */
  const observer = useRef<MutationObserver | null>(null);
  /** Non-null from a palette open until its close step has run. */
  const palette = useRef<PaletteRecord | null>(null);
  /** A key is down (a keydown seen, no keyup or window blur since). */
  const keyHeld = useRef(false);
  /** The close step waits for the closing key's release. */
  const closePending = useRef(false);

  const paletteOpen = useUiStore((s) => s.paletteOpen);

  // The palette clause: open, or its close step not yet run.
  const paletteHolds = (): boolean =>
    useUiStore.getState().paletteOpen || palette.current !== null;

  // HOLDS THE FOCUS: the palette clause, or a connected field focused (an
  // input method's composition runs in one).
  const holdsTheFocus = (active: Element | null): boolean =>
    paletteHolds() ||
    (active !== null && active.isConnected && isTextEntry(active));

  // CLEAR
  const clear = (): void => {
    waiting.current = null;
    held.current = null;
    observer.current?.disconnect();
  };

  // OBSERVE: again at every arming (it only replaces the options), so a
  // StrictMode re-run that disconnected it re-arms it. Its callback is V6.
  const observe = (): void => {
    observer.current ??= new MutationObserver(() => onMutation());
    observer.current.observe(document.body, { childList: true, subtree: true });
  };

  // A re-check of the live head, the live box and the live active element.
  const recheck = useEffectEvent((): void => {
    // R0: no move waits.
    if (waiting.current === null) return;
    const node = box.current;
    // R1: no head, or its box gone ("discard vanished requests").
    if (headId === null || node === null || !node.isConnected) {
      clear();
      return;
    }
    // R2: the wait is for another head; its arrival decided already.
    if (waiting.current !== headId) return;
    const active = document.activeElement;
    // R3: the person reached the card.
    if (active !== null && node.contains(active)) {
      clear();
      return;
    }
    // R4: "Keep deferring there".
    if (holdsTheFocus(active)) {
      if (!paletteHolds() && isTextEntry(active)) held.current = active;
      observe();
      return;
    }
    // R5: "neutral/background or prior control gone".
    if (isNeutral(active)) {
      clear();
      node.focus();
      return;
    }
    // R6: a deliberate focus on another control is not overridden; the wait
    // ends.
    clear();
  });

  // V6: re-check only when the field the wait held has left the document.
  const onMutation = useEffectEvent((): void => {
    const field = held.current;
    if (field === null || field.isConnected) return;
    held.current = null;
    recheck();
  });

  // S1, ARRIVAL: a new head id has committed.
  const arrive = useEffectEvent((): void => {
    const node = box.current;
    // A1: no head, or no box to focus.
    if (headId === null || node === null || !node.isConnected) {
      clear();
      return;
    }
    const active = document.activeElement;
    // A2: the focus is already in this box.
    if (active !== null && node.contains(active)) {
      clear();
      return;
    }
    // A3: defer while the palette is open or a field holds the focus.
    if (holdsTheFocus(active)) {
      waiting.current = headId;
      held.current = !paletteHolds() && isTextEntry(active) ? active : null;
      observe();
      return;
    }
    // A4 (the old card held the focus: its removal left the page) and A6
    // (nothing in particular held it): the container, never Approve.
    if (isNeutral(active)) {
      clear();
      node.focus();
      return;
    }
    // A5: a deliberately focused control is left alone.
    clear();
  });

  // The close step (V8, V16): once per close, everything read live.
  const closeStep = useEffectEvent((): void => {
    const record = palette.current;
    palette.current = null;
    // C0: this close's step already ran.
    if (record === null) return;
    // C1: "restore focus only while an approval waits".
    if (headId === null) return;
    // C2: a command navigated elsewhere; its destination is kept.
    if (useUiStore.getState().view !== record.view) return;
    const active = document.activeElement;
    // C3: "Respect explicit focus".
    if (!isNeutral(active)) {
      recheck();
      return;
    }
    // C4: the field the palette was opened from, if still valid; its
    // `focusin` re-checks, and a waiting move keeps waiting there.
    const opener = record.opener;
    if (
      opener instanceof HTMLElement &&
      opener.isConnected &&
      opener.closest("[hidden], [inert]") === null &&
      !opener.matches(":disabled") &&
      isTextEntry(opener) &&
      useUiStore.getState().view === record.view
    ) {
      opener.focus();
      return;
    }
    // C5: the current request's container, read now — never a button, never
    // an earlier request's box.
    const node = box.current;
    if (node !== null && node.isConnected) {
      clear();
      node.focus();
    }
  });

  // V7: remember the opener at every open (also at a mount under an open
  // palette); a reopen before the close step ran keeps the first record.
  const paletteOpened = useEffectEvent((): void => {
    if (palette.current === null) {
      palette.current = {
        opener: document.activeElement,
        view: useUiStore.getState().view,
      };
    }
    closePending.current = false;
  });

  // V8: the palette closed; the close step waits for a held key's release.
  const paletteClosed = useEffectEvent((): void => {
    if (palette.current === null) return;
    if (keyHeld.current) closePending.current = true;
    else closeStep();
  });

  // V16: the key state.
  const keyDown = useEffectEvent((): void => {
    keyHeld.current = true;
  });
  const keyReleased = useEffectEvent((): void => {
    keyHeld.current = false;
    if (!closePending.current) return;
    closePending.current = false;
    closeStep();
  });

  // V1, V2, V3: `focusin` re-checks; a `focusout` only when it goes to the
  // page (its `relatedTarget` is null), since the `focusin` that follows a
  // move to another element re-checks it.
  const focusIn = useEffectEvent((): void => {
    recheck();
  });
  const focusOut = useEffectEvent((event: FocusEvent): void => {
    if (event.relatedTarget === null) recheck();
  });

  // S1: ARRIVAL, in the commit that drew the new head's box.
  useLayoutEffect(() => {
    arrive();
  }, [headId]);

  // V7, read before the palette's own effect focuses its input.
  useLayoutEffect(() => {
    if (paletteOpen) paletteOpened();
  }, [paletteOpen]);

  // V8, after the commit that removed the dialog.
  useEffect(() => {
    if (!paletteOpen) paletteClosed();
  }, [paletteOpen]);

  // S5: the listeners, and V15's cleanup. No composition listener: a
  // composition's end alone moves nothing (V4, V5).
  useEffect(() => {
    const onFocusIn = (): void => focusIn();
    const onFocusOut = (event: FocusEvent): void => focusOut(event);
    const onKeyDown = (): void => keyDown();
    const onKeyUp = (): void => keyReleased();
    const onWindowBlur = (): void => keyReleased();
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    window.addEventListener("keydown", onKeyDown, { capture: true });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      window.removeEventListener("keydown", onKeyDown, { capture: true });
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      observer.current?.disconnect();
      waiting.current = null;
      held.current = null;
      palette.current = null;
      keyHeld.current = false;
      closePending.current = false;
    };
  }, []);

  return box;
}

export interface ChatViewProps {
  /**
   * Overrides §3.18's `WorkPane` in the aside's work mode. Left unset, the
   * real pane renders — see `WorkPaneSlot`.
   */
  renderWorkPane?: WorkPaneRenderer;
}

export default function ChatView({
  renderWorkPane = renderDefaultWorkPane,
}: ChatViewProps = {}) {
  const dense = useUiStore((s) => s.dense);
  const toggleDense = useUiStore((s) => s.toggleDense);
  const showAside = useUiStore(selectShowAside);
  const transcriptMaxWidth = useUiStore(selectTranscriptMaxWidth);
  const panelOn = useUiStore(selectPanelOn);
  const workClosed = useUiStore(selectWorkClosed);
  const panelArtifactId = useUiStore((s) => s.panelArtifactId);
  const asideWidth = useUiStore((s) => s.paneWidths.workW);
  const sessionsOpen = useUiStore((s) => s.sessionsOpen);
  const sessionsWidth = useUiStore((s) => s.paneWidths.chatSessionsW);
  const openSessions = useUiStore((s) => s.openSessions);
  const closeSessions = useUiStore((s) => s.closeSessions);
  const openWorkPane = useUiStore((s) => s.openWorkPane);
  const closeWorkPane = useUiStore((s) => s.closeWorkPane);
  const closePanel = useUiStore((s) => s.closePanel);
  const setView = useUiStore((s) => s.setView);
  const focusRun = useUiStore((s) => s.focusRun);
  const setSettingsSection = useUiStore((s) => s.setSettingsSection);
  const clearSteerTarget = useUiStore((s) => s.clearSteerTarget);
  const showToast = useUiStore((s) => s.showToast);

  const model = useUiStore((s) => s.model);
  const setModel = useUiStore((s) => s.setModel);
  const modelPickerOpen = useUiStore((s) => s.modelPickerOpen);
  const toggleModelPicker = useUiStore((s) => s.toggleModelPicker);
  const closeModelPicker = useUiStore((s) => s.closeModelPicker);

  const models = useModels();
  const orchestrator = useOrchestratorConfig();
  // `GET /v1/status` answers about the request's own project, so the path is
  // part of its key — the same one the rest of the window asks with.
  const projectPath = useProjectStore((s) => s.path);
  // N-GUI-1: Send waits while the window first reads which store the daemon
  // serves; a read that failed is said in one line, and Send is free again.
  const storePhase = useStoreScope((s) => s.phase);
  const storeMessage = useStoreScope((s) => s.message);

  const session = useChatSession();
  const sidebar = useSessionSidebar(session.laneKey, session.sessionId);
  // Design 11 §5 (CQ-7): the conversation's working state rides its row in
  // the list the sidebar already holds; so does the previous conversation's
  // `ended_at` for the "Continuing from" line.
  const current =
    sidebar.sessions.find((row) => row.id === sidebar.selectedId) ?? null;
  const continuedFrom = session.continuedFrom;
  const continuedFromEnded =
    continuedFrom === null
      ? null
      : (sidebar.sessions.find((row) => row.id === continuedFrom.session_id)
          ?.ended_at ?? null);

  // The app root owns the key ladder (§4.5), the rail's blocked lane bar and
  // the palette's `Approve` row; all three read this one published slot.
  usePublishConfirmation(
    session.blocked &&
      session.pendingToolName !== null &&
      session.pendingRequestId !== null
      ? {
          toolName: session.pendingToolName,
          hidden: session.pendingHidden,
          count: session.pendingCount,
          runId: session.blockedRunId,
          requestId: session.pendingRequestId,
          approve: session.approve,
          deny: session.denyRequest,
        }
      : null,
  );

  // N-GUI-3: the approval box, keyed by the head request below, and the rule
  // that gives it the keyboard focus.
  const approvalBox = useApprovalBoxFocus(
    session.blocked ? session.pendingRequestId : null,
  );

  // The store holds no default model on purpose — the daemon's own default is
  // the only truthful starting value (§4.2 seeds a literal; this does not).
  // Once seeded, the label and the turn agree: every send carries this id as
  // `model`, so what the composer says is what answers — which is why the seed
  // is the daemon's **effective** default and not its configured one (G9): on
  // a local-only install `[orchestrator] model` names a model nothing serves,
  // and a turn that names it is refused outright. `GET /v1/status` is this
  // window's own polling query (the Models banner reads the same block), so
  // this costs a cache read, and the `llm` key moves on a provider toggle and
  // on a models refresh — which is what keeps the held id true afterwards.
  //
  // The whole block is kept as well, for the first-run card (D-G): it is
  // `DaemonLlmStatus | null | undefined`, and `undefined` — the status has not
  // answered — must stay distinct from the daemon's own `null`.
  const daemonLlm = useDaemonStatus(projectPath).data?.llm;
  const effectiveModel = daemonLlm?.effective_default_model;
  const modelRows = models.data;
  useEffect(() => {
    const decision = decideChatModel({
      held: model,
      effective: effectiveModel,
      models: modelRows,
    });
    if (decision.action === "keep") return;
    setModel(decision.model);
    if (decision.action === "seed") return;
    const provider =
      decision.model === null
        ? null
        : (modelRows?.find((entry) => entry.id === decision.model)?.provider ??
          null);
    showToast(modelReplacedToast(decision.model, provider, decision.previous));
  }, [model, effectiveModel, modelRows, setModel, showToast]);

  /**
   * The window is too narrow for both side columns (T2).
   *
   * Applied on resize and on mount, and **only** then: the collapse is the
   * window making a choice the layout can no longer avoid, not a rule that
   * runs on every render. That is what lets the owner re-open a column in a
   * narrow window — a deliberate trade of transcript width for the list — and
   * keep it until they change the window again. It never re-opens one either,
   * for the mirror-image reason.
   */
  useEffect(() => {
    const fit = (): void => {
      const { paneWidths, sessionsOpen, workOpen, panelArtifactId } =
        useUiStore.getState();
      const room = chatPaneFit(window.innerWidth, {
        sessions: paneWidths.chatSessionsW,
        aside: paneWidths.workW,
      });
      if (!room.sessions && sessionsOpen) closeSessions();
      // `closePanel`, not `closeWorkPane`: the aside is one slot with two
      // modes (§8.4), and closing only the Work half would leave a file panel
      // occupying the width that just ran out.
      if (!room.aside && (workOpen || panelArtifactId !== null)) closePanel();
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [closeSessions, closePanel]);

  // Follow the transcript: a new row, or another delta on the live row.
  const scroller = useRef<HTMLDivElement>(null);
  const itemCount = session.items.length;
  const lastItem = session.items.at(-1);
  const liveLength = lastItem?.kind === "assistant" ? lastItem.text.length : 0;
  useEffect(() => {
    const node = scroller.current;
    if (node === null) return;
    node.scrollTop = node.scrollHeight;
  }, [itemCount, liveLength]);

  const activeCount = session.activeRuns.length;

  // One way to Settings → Models & keys, shared by the model picker's footer
  // and the first-run card. Closing the picker from the card is a no-op.
  const openModelSettings = useCallback(() => {
    closeModelPicker();
    setSettingsSection("models");
    setView("settings");
  }, [closeModelPicker, setSettingsSection, setView]);

  const composer = (
    <Composer
      blocked={session.blocked}
      pendingToolName={session.pendingToolName ?? undefined}
      pendingHidden={session.pendingHidden}
      pendingCount={session.pendingCount}
      answering={session.answering}
      onApprove={session.approve}
      onDeny={session.deny}
      onAlwaysAllow={session.alwaysAllow}
      perCall={session.pendingPerCall}
      value={session.draft}
      onChange={session.setDraft}
      onSend={session.send}
      sending={session.sending}
      held={storePhase === "pending"}
      steer={session.steer}
      onClearSteer={clearSteerTarget}
      attachments={session.attachments}
      onAttachFiles={session.attachFiles}
      onRemoveAttachment={session.removeAttachment}
      attachmentError={session.attachmentError}
      models={models.data ?? []}
      model={model}
      modelStatus={
        models.isLoading ? "loading" : models.isError ? "error" : "ready"
      }
      modelPickerOpen={modelPickerOpen}
      onToggleModelPicker={toggleModelPicker}
      onCloseModelPicker={closeModelPicker}
      // GAP-13 (closed): the pick is carried on each `POST /v1/chat` as
      // that turn's `model`, so it governs this conversation and writes
      // nothing. Changing the *daemon* default is a different action, in
      // Settings → Models & keys, and this no longer does it by side
      // effect.
      onPickModel={(modelId) => {
        setModel(modelId);
        const provider =
          models.data?.find((entry) => entry.id === modelId)?.provider ??
          "unknown provider";
        showToast(`Chat model → ${modelId} (${provider})`);
      }}
      modelNote={MODEL_SCOPE_NOTE}
      onManageProviders={openModelSettings}
      spend={
        orchestrator.data === undefined
          ? null
          : formatSpend(orchestrator.data.daily_cost_usd)
      }
    />
  );

  return (
    <>
      {/* A lane holds many conversations since migration 039; this is the one
          surface that says so, and the only place "New chat" exists. It is a
          resizable, collapsible column like the app's other three — a fourth
          fixed one would have broken `AppShell`'s minimum-window budget. */}
      {sessionsOpen && (
        <>
          <SessionSidebar
            sessions={sidebar.sessions}
            selectedId={sidebar.selectedId}
            loading={sidebar.loading}
            error={sidebar.error}
            busyId={sidebar.busyId}
            creating={sidebar.creating}
            actionError={sidebar.actionError}
            windowProject={sidebar.windowProject}
            width={sessionsWidth}
            loaded={sidebar.loaded}
            total={sidebar.total}
            loadingMore={sidebar.loadingMore}
            onLoadMore={sidebar.loadMore}
            onCollapse={closeSessions}
            onNewChat={sidebar.newChat}
            onStartFresh={sidebar.startFresh}
            onSelect={sidebar.select}
            onRename={sidebar.rename}
            onArchive={sidebar.archive}
            onDelete={sidebar.remove}
          />
          <Resizer
            paneKey="chatSessionsW"
            direction={1}
            label="conversations pane"
          />
        </>
      )}

      <section className="flex min-w-0 flex-1 flex-col bg-main">
        <PaneHeader title="Chat" variant="chat" meta={formatHeaderDate()}>
          {!sessionsOpen && (
            <button
              type="button"
              onClick={openSessions}
              className="cursor-pointer border-none bg-transparent p-0 font-mono text-2xs tracking-label text-muted-fg uppercase transition-colors duration-120 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue"
            >
              Conversations
            </button>
          )}
          {workClosed && activeCount > 0 && (
            <RunningNowPill count={activeCount} onOpen={openWorkPane} />
          )}
          <DensityToggle dense={dense} onToggle={toggleDense} />
        </PaneHeader>

        <div
          ref={scroller}
          className="min-h-0 sc flex-1 overflow-y-auto pt-[30px] pb-[10px]"
        >
          <div
            className="mx-auto px-[26px]"
            style={{ maxWidth: transcriptMaxWidth }}
          >
            {continuedFrom !== null && (
              <ContinuingFromLine
                continuedFrom={continuedFrom}
                endedAt={continuedFromEnded}
              />
            )}
            {/* D-G: drawn only on the daemon's explicit `null`, never on a
                status that has not answered yet, and only while the
                transcript is empty — a conversation whose model went away
                mid-way hears it from the daemon's own answer instead. Above
                the error lines because it is the problem to fix first. */}
            {session.items.length === 0 &&
              firstRunState(effectiveModel) === "no-model" && (
                <FirstRunCard
                  llm={daemonLlm}
                  onOpenSettings={openModelSettings}
                />
              )}
            {session.historyError !== null && (
              <p className="mb-[20px] font-mono text-2xs-plus text-faint">
                Could not load this lane: {session.historyError.message}
              </p>
            )}
            {/* The message's own closing period is dropped: the line ends
                it with one. */}
            {storePhase === "failed" && (
              <p className="mb-[20px] font-mono text-2xs-plus text-faint">
                Could not read which store the daemon serves:{" "}
                {storeMessage?.replace(/\.$/, "")}. Its saved project and pins
                were not loaded.
              </p>
            )}
            {/* V9: the same line for the same reason — a snapshot that could
                not be read is not "nothing is waiting", and a run blocked on
                a prompt this window never drew will sit there until it times
                out. Live frames keep arriving regardless. */}
            {session.confirmationsError !== null && (
              <p className="mb-[20px] font-mono text-2xs-plus text-faint">
                Could not check for pending approvals:{" "}
                {session.confirmationsError.message}
              </p>
            )}
            <Transcript items={session.items} dense={dense} />
            {session.sendError !== null && (
              <p
                role="alert"
                className="mb-[20px] font-mono text-2xs-plus text-red-ink"
              >
                {session.sendError}
              </p>
            )}
            <SendOutcomeEntries
              ops={session.sendOps}
              onDiscard={session.discardSendOp}
            />
          </div>
        </div>

        {/* The lane's pending follow-ups sit with the control that fills
            them: `Queue follow-up` aims the composer, and this is what the
            queue looks like afterwards. */}
        <div className="shrink-0 bg-main px-[26px]">
          <div className="mx-auto max-w-transcript">
            <FollowupQueue
              followups={session.followups}
              error={session.followupsError}
              cancellingId={session.cancellingFollowupId}
              onCancel={session.cancelFollowup}
            />
          </div>
        </div>

        {/* N-GUI-3: while a prompt is pending, the blocked bar sits in one
            container keyed by the head request, so each new head is a new
            element that takes the keyboard focus. Enter on it does nothing:
            it has no key or click handler; Tab reaches Approve. Its name is
            the app's own words only. */}
        {session.blocked ? (
          <div
            key={session.pendingRequestId}
            ref={approvalBox}
            role="group"
            tabIndex={-1}
            aria-label="Pending approval"
            className="shrink-0 focus:outline-2 focus:-outline-offset-2 focus:outline-blue"
          >
            {composer}
          </div>
        ) : (
          composer
        )}
      </section>

      {showAside && (
        <Resizer paneKey="workW" direction={-1} label="chat side pane" />
      )}

      {showAside && (
        <aside
          aria-label={panelOn ? "File panel" : "Work pane"}
          style={{ width: asideWidth }}
          className="flex shrink-0 flex-col border-l border-line-strong bg-canvas"
        >
          {panelOn && panelArtifactId !== null ? (
            <FilePanelSlot artifactId={panelArtifactId} />
          ) : (
            <>
              {/* Design 11 §5: the conversation's working state, above the
                  Work pane in the slot's work mode. */}
              <WorkingStateCard
                state={current?.working_state ?? null}
                updatedAt={current?.working_state_updated_at ?? null}
                onOpenRun={(runId) =>
                  runId === null ? setView("work") : focusRun(runId)
                }
                onOpenLibrary={() => setView("library")}
              />
              {renderWorkPane({
                blocked: session.blocked,
                blockedRunId: session.blockedRunId,
                blockedOn: session.pendingToolName,
                blockedHidden: session.pendingHidden,
                onFullView: () => setView("work"),
                onCollapse: closeWorkPane,
              })}
            </>
          )}
        </aside>
      )}
    </>
  );
}
