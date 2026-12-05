/**
 * Query-key namespace.
 *
 * Every key starts with a domain segment so a WS event can invalidate a whole
 * domain (`["tasks"]`) without knowing which variants are mounted.
 */

import type { ChatHistoryQuery } from "./api/chat";
import type { NoteScope, NoteStatus } from "./api/memories";
import type { ListSessionsQuery } from "./api/sessions";
import type { EventHistoryQuery } from "./api/telemetry";
import type { ListTasksQuery } from "./api/tasks";
import type { LlmUsageQuery } from "./api/usage";
import type { TelemetryQuery } from "./api/orchestrator";

export const qk = {
  health: () => ["health"] as const,

  /**
   * `GET /v1/status`. The window's project is part of the key because the
   * route answers a question *about the request* — a different
   * `x-workspace-path` is a different answer, not a stale one.
   */
  status: (workspacePath: string | null) => ["status", workspacePath] as const,
  /**
   * Every window's `GET /v1/status`, whatever project it asked about — what a
   * write that changes the daemon's answer invalidates (G2). A toggle, a model
   * refresh and a new default model all move `llm.effective_default_model`,
   * and the banner that reads it was a poll behind them.
   */
  statusAll: () => ["status"] as const,
  /**
   * `GET /v1/status` with no project, read once to learn which store the
   * daemon serves (`hooks/useServedStore`, N-GUI-1). Keyed by the cached
   * connection's `instanceId`, so a replaced daemon is asked afresh and an
   * answer of the one the window left is never the one it shows.
   */
  servedStore: (instanceId: string | null) =>
    ["served-store", instanceId] as const,

  chat: {
    all: () => ["chat"] as const,
    history: (query: ChatHistoryQuery) => ["chat", "history", query] as const,
    feedback: (messageId: number) => ["chat", "feedback", messageId] as const,
    /**
     * `GET /v1/chat/confirmations` (S9) — the prompts a run is waiting on.
     *
     * Under `chat` so a resync invalidates it with everything else, which is
     * what makes a reconnected window pick up a prompt raised while it was
     * away.
     */
    confirmations: () => ["chat", "confirmations"] as const,
  },

  sessions: {
    all: () => ["sessions"] as const,
    list: (query: ListSessionsQuery) => ["sessions", "list", query] as const,
    messages: (
      id: string,
      query: { limit?: number; offset?: number; before_id?: number },
    ) => ["sessions", "messages", id, query] as const,
  },

  tasks: {
    all: () => ["tasks"] as const,
    list: (query: ListTasksQuery) => ["tasks", "list", query] as const,
    detail: (id: string) => ["tasks", "detail", id] as const,
    timeline: (id: string) => ["tasks", "timeline", id] as const,
    eventLog: (id: string) => ["tasks", "event-log", id] as const,
  },

  files: {
    all: () => ["files"] as const,
    metadata: (id: string) => ["files", "metadata", id] as const,
    content: (id: string) => ["files", "content", id] as const,
  },

  artifacts: {
    all: () => ["artifacts"] as const,
    /** Every list and feed, whatever its query — the prefix of `list`. */
    lists: () => ["artifacts", "list"] as const,
    list: (query: Record<string, unknown>) =>
      ["artifacts", "list", query] as const,
    detail: (id: string) => ["artifacts", "detail", id] as const,
    content: (id: string) => ["artifacts", "content", id] as const,
    versions: (id: string) => ["artifacts", "versions", id] as const,
    diff: (id: string, from: number, to: number) =>
      ["artifacts", "diff", id, from, to] as const,
  },

  settings: {
    all: () => ["settings"] as const,
    llm: () => ["settings", "llm"] as const,
    keyStatus: () => ["settings", "key-status"] as const,
    providerUsage: () => ["settings", "provider-usage"] as const,
    credentials: () => ["settings", "credentials"] as const,
    cliBackends: () => ["settings", "cli-backends"] as const,
  },

  models: {
    all: () => ["models"] as const,
    list: () => ["models", "list"] as const,
  },

  usage: {
    all: () => ["usage"] as const,
    calls: (query: LlmUsageQuery) => ["usage", "calls", query] as const,
    daily: (query: { agentId?: string; date?: string; limit?: number }) =>
      ["usage", "daily", query] as const,
    /** `GET /v1/usage/summary?window=today` — the daemon picks the day. */
    summary: () => ["usage", "summary"] as const,
  },

  orchestrator: {
    all: () => ["orchestrator"] as const,
    config: () => ["orchestrator", "config"] as const,
    latency: (query: TelemetryQuery) =>
      ["orchestrator", "latency", query] as const,
    latencyAggregate: (query: { from?: string; to?: string }) =>
      ["orchestrator", "latency-aggregate", query] as const,
    decisions: (query: TelemetryQuery) =>
      ["orchestrator", "decisions", query] as const,
  },

  /** MCP servers and plugins in one list (ADR-030 §9.2). */
  extensions: {
    all: () => ["extensions"] as const,
    list: () => ["extensions", "list"] as const,
  },

  tools: {
    all: () => ["tools"] as const,
    list: () => ["tools", "list"] as const,
  },

  connectors: {
    all: () => ["connectors"] as const,
    list: () => ["connectors", "list"] as const,
    settings: (id: string) => ["connectors", "settings", id] as const,
  },

  skills: {
    all: () => ["skills"] as const,
    health: () => ["skills", "health"] as const,
    catalog: () => ["skills", "catalog"] as const,
    diagnostics: () => ["skills", "diagnostics"] as const,
  },

  agents: {
    all: () => ["agents"] as const,
    templates: () => ["agents", "templates"] as const,
    template: (id: string) => ["agents", "template", id] as const,
    instances: () => ["agents", "instances"] as const,
    detail: (id: string) => ["agents", "detail", id] as const,
    config: (id: string) => ["agents", "config", id] as const,
  },

  events: {
    all: () => ["events"] as const,
    history: (query: EventHistoryQuery) =>
      ["events", "history", query] as const,
  },

  followups: {
    all: () => ["followups"] as const,
    list: (laneKey: string) => ["followups", "list", laneKey] as const,
  },

  daemon: {
    all: () => ["daemon"] as const,
    statusDetail: () => ["daemon", "status-detail"] as const,
  },

  /**
   * `/v1/memories*` (memory redesign, design §7a). The window's project is part
   * of every key, for the reason `status` carries it: `x-workspace-path` picks
   * the partitions a request can see, so another project is another answer.
   * `["memory"]` is the prefix `memory_changed` invalidates (G30) — the view
   * never polls.
   */
  memory: {
    all: () => ["memory"] as const,
    list: (
      query: { scope: NoteScope; status: NoteStatus },
      workspacePath: string | null,
    ) => ["memory", "list", query, workspacePath] as const,
    search: (
      query: { q: string; scope: NoteScope },
      workspacePath: string | null,
    ) => ["memory", "search", query, workspacePath] as const,
    recentlyLearned: (workspacePath: string | null) =>
      ["memory", "recently-learned", workspacePath] as const,
    suggestions: (workspacePath: string | null) =>
      ["memory", "suggestions", workspacePath] as const,
    detail: (id: string, workspacePath: string | null) =>
      ["memory", "detail", id, workspacePath] as const,
    /** One kept `.history` copy — immutable, so it is never stale. */
    revision: (id: string, revision: string, workspacePath: string | null) =>
      ["memory", "revision", id, revision, workspacePath] as const,
    history: (id: string, workspacePath: string | null) =>
      ["memory", "history", id, workspacePath] as const,
  },

  /**
   * `GET /v1/persona/user`. No event names a `USER.md` write, so nothing but
   * this window's own save invalidates it; a write from elsewhere reaches the
   * editor as a `409` on save, which is the design's answer (§6).
   */
  persona: {
    all: () => ["persona"] as const,
    user: () => ["persona", "user"] as const,
  },

  /**
   * `/v1/workspaces`. `list` is every project the home store records;
   * `detail` is one path's resolution, keyed by the path because another
   * path is a different answer, not a stale one. `["workspaces"]` is the
   * prefix a life-cycle write invalidates.
   */
  workspaces: {
    all: () => ["workspaces"] as const,
    list: () => ["workspaces", "list"] as const,
    detail: (path: string) => ["workspaces", "detail", path] as const,
  },
} as const;
