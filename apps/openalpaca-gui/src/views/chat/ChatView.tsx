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
 */

import { useCallback, useEffect, useRef } from "react";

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
} from "@/stores/ui";

import { decideChatModel, modelReplacedToast } from "./chat-model";
import { ContinuingFromLine } from "./ContinuingFromLine";
import { FilePanelSlot } from "./FilePanelSlot";
import { firstRunState } from "./first-run";
import { FirstRunCard } from "./FirstRunCard";
import { Transcript } from "./Transcript";
import { useChatSession } from "./useChatSession";
import { useSessionSidebar } from "./useSessionSidebar";
import { WorkingStateCard } from "./WorkingStateCard";
import { renderDefaultWorkPane, type WorkPaneRenderer } from "./WorkPaneSlot";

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
    session.blocked && session.pendingToolName !== null
      ? {
          toolName: session.pendingToolName,
          hidden: session.pendingHidden,
          count: session.pendingCount,
          runId: session.blockedRunId,
          approve: session.approve,
          deny: session.deny,
        }
      : null,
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
