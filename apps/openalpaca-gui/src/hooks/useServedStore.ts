/**
 * The window learns which store the daemon serves, and restores that store's
 * project and pins (N-GUI-1; Astra's decisions of 2026-12-01 under the
 * owner's delegation).
 *
 * It asks `GET /v1/status` with no project header, once, in a query of its
 * own keyed by the cached connection's `instanceId`: every change of the
 * connection (a first bootstrap, a replacement, a reset) asks again under a
 * new key, and the old key's request is cancelled when the hook leaves it.
 * An answer is applied only where the hook observes it, and only while its
 * key's instance is still the cached connection — read when it is applied,
 * since a render can show an answer and the connection move before its
 * effect runs.
 *
 * A `home_root` that names an absolute folder, its trailing separators
 * trimmed, restores the scope (`stores/store-scope`) and then — once — the
 * project store's and the ui store's values for that root. Anything else is
 * a failed read: one line in the chat (`ChatView`), Send free, no project.
 * A failed read stays armed: a resync, a change of the connection and a
 * re-ask every 30 s while it is failed (only while the window is shown)
 * recover it on the same connection. Once restored the query is skipped and
 * a later daemon restart changes nothing here.
 *
 * A daemon replaced while the store is still unknown drops what the person
 * changed in that moment (a project chosen or cleared, pins set or taken
 * off); a chat already started keeps its project (`stores/project`).
 *
 * Mounted once, in `AppFrame`, beside `useProjectFollow`.
 */

import { skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";

import { useStopIntent } from "@/hooks/useConnection";
import { getDaemonStatus } from "@/lib/api/status";
import {
  getCachedConnection,
  subscribeConnection,
  subscribeInstanceChange,
} from "@/lib/connection";
import { qk } from "@/lib/query-keys";
import { normalizeProjectPath, useProjectStore } from "@/stores/project";
import { useStoreScope } from "@/stores/store-scope";
import { useUiStore } from "@/stores/ui";

/** The failure's message for an answer that names no usable store folder. */
const NO_STORE_FOLDER = "its answer named no store folder";

/** The re-ask while the read has failed: `useDaemonStatus`'s own cadence. */
const FAILED_REASK_MS = 30_000;

function cachedInstanceId(): string | null {
  return getCachedConnection()?.instanceId ?? null;
}

export function useServedStore(): void {
  const phase = useStoreScope((s) => s.phase);
  const stopped = useStopIntent() !== null;
  const instanceId = useSyncExternalStore(
    subscribeConnection,
    cachedInstanceId,
  );
  const armed = phase !== "restored" && !stopped;

  const query = useQuery({
    queryKey: qk.servedStore(instanceId),
    queryFn: armed ? ({ signal }) => getDaemonStatus(null, signal) : skipToken,
    refetchInterval: phase === "failed" ? FAILED_REASK_MS : false,
  });
  const { data, error, status } = query;

  // A successful answer: applied only while its key's instance is the cached
  // connection, read now (an answer of the daemon the window left is dropped,
  // and the key's move has already asked the current one).
  useEffect(() => {
    if (status !== "success" || data === undefined) return;
    if (instanceId === null || instanceId !== cachedInstanceId()) return;
    const root = normalizeProjectPath(data.home_root);
    if (root === null) {
      useStoreScope.getState().fail(NO_STORE_FOLDER);
      return;
    }
    // Once per window: the stores' restore runs only for the restore that
    // applied.
    if (!useStoreScope.getState().restore(root)) return;
    useProjectStore.getState().restoreFor(root);
    useUiStore.getState().restorePinsFor(root);
  }, [data, status, instanceId]);

  // A failed read of the current connection (`null` and `null` when the
  // bootstrap itself failed): one line, Send free, the stores untouched.
  useEffect(() => {
    if (status !== "error" || error === null) return;
    if (instanceId !== cachedInstanceId()) return;
    useStoreScope.getState().fail(error.message);
  }, [error, status, instanceId]);

  // The connection replaced while the store is unknown: what was changed in
  // that moment goes. After the restore a replacement changes nothing.
  useEffect(
    () =>
      subscribeInstanceChange(() => {
        if (useStoreScope.getState().phase === "restored") return;
        useProjectStore.getState().discardInterim();
        useUiStore.getState().discardInterimPins();
      }),
    [],
  );
}
