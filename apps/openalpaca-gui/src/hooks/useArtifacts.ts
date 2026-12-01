/**
 * The artifact resource as React state (plan §4.9).
 *
 * These four queries replace the `Availability`-returning stubs the Library was
 * written against while `/v1/artifacts*` did not exist. Every one of them keys
 * off `qk.artifacts.*`, which is what the `artifact_written` WebSocket frame
 * invalidates (`lib/query-client.ts`), so a file an agent writes appears in the
 * Library without a reload.
 *
 * Pins are server state: `useTogglePin` writes the local cache first so the
 * star flips instantly, sends `PUT …/pin`, and then takes whatever the daemon
 * answered — including a revert if the call failed. The list and detail queries
 * do the same reconciliation for every row they carry, so `oa-pins` can never
 * drift into claiming a pin the daemon does not have.
 *
 * The mirror is kept per served store (N-GUI-1, `stores/ui`). While the window
 * does not yet know which store the daemon serves, an answer of a daemon it has
 * since left writes no pin: a pin answered after the daemon was replaced in
 * that moment, and a list page whose connection is gone by the time it would
 * be mirrored, change nothing of the new store's pins.
 */

import {
  skipToken,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import {
  artifactContentUrl,
  getArtifact,
  getArtifactDiff,
  getArtifactText,
  listArtifactVersions,
  listArtifacts,
  setArtifactPinned,
  type Artifact,
  type ArtifactDiff,
  type ArtifactListPage,
  type ArtifactPinState,
  type ArtifactVersion,
  type ListArtifactsQuery,
} from "@/lib/api/artifacts";
import { getCachedConnection, subscribeConnection } from "@/lib/connection";
import { qk } from "@/lib/query-keys";
import {
  useStoreScope,
  watchReplacement,
  type ReplacementWatch,
} from "@/stores/store-scope";
import { useUiStore } from "@/stores/ui";

function cachedInstanceId(): string | null {
  return getCachedConnection()?.instanceId ?? null;
}

/**
 * Mirror what the server said about these rows' pins into the local cache.
 *
 * While the served store is not yet known, a page rendered under a connection
 * that is no longer the cached one by the time this runs (the daemon replaced
 * between the render and its effect) is not mirrored: it is the old daemon's.
 */
function useSyncedPins(artifacts: readonly Artifact[] | undefined): void {
  const instanceId = useSyncExternalStore(
    subscribeConnection,
    cachedInstanceId,
  );
  useEffect(() => {
    if (artifacts === undefined || artifacts.length === 0) return;
    if (
      useStoreScope.getState().phase !== "restored" &&
      cachedInstanceId() !== instanceId
    )
      return;
    useUiStore
      .getState()
      .syncPins(
        Object.fromEntries(
          artifacts.map((artifact) => [artifact.id, artifact.pinned]),
        ),
      );
  }, [artifacts, instanceId]);
}

export interface UseArtifactsOptions {
  /** Left unset the query runs; the palette turns it off while it is closed. */
  enabled?: boolean;
}

/** `GET /v1/artifacts` — the Library list, and any run- or name-scoped slice. */
export function useArtifacts(
  query: ListArtifactsQuery = {},
  options: UseArtifactsOptions = {},
): UseQueryResult<ArtifactListPage> {
  const result = useQuery({
    queryKey: qk.artifacts.list(query as Record<string, unknown>),
    queryFn: ({ signal }) => listArtifacts(query, signal),
    enabled: options.enabled ?? true,
  });
  useSyncedPins(result.data?.artifacts);
  return result;
}

/** Enough rows to fill the pane; the rest is one `Load more` away. */
export const ARTIFACT_PAGE_SIZE = 200;

export interface ArtifactFeed {
  /** Every row loaded so far, in server order. */
  artifacts: Artifact[];
  /** The unpaged count the daemon reported, or `null` before the first page. */
  total: number | null;
  loading: boolean;
  error: Error | null;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
}

/**
 * The Library's list: `GET /v1/artifacts` paged by `limit`/`offset`.
 *
 * Infinite rather than one big request because `total` can be any size and the
 * route caps a page at 500 rows; an invalidation (an `artifact_written` frame)
 * refetches the pages already loaded, so a new file appears without losing the
 * reader's place.
 */
export function useArtifactFeed(
  query: ListArtifactsQuery = {},
  pageSize: number = ARTIFACT_PAGE_SIZE,
): ArtifactFeed {
  const result = useInfiniteQuery({
    queryKey: qk.artifacts.list({ ...query, pageSize }),
    queryFn: ({ pageParam, signal }) =>
      listArtifacts({ ...query, limit: pageSize, offset: pageParam }, signal),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, page) => n + page.artifacts.length, 0);
      // A page that came back empty means the count and the rows disagree;
      // stop rather than asking for the same offset forever.
      if (last.artifacts.length === 0) return undefined;
      return loaded < last.total ? loaded : undefined;
    },
  });

  const pages = result.data?.pages;
  const artifacts = useMemo(
    () => (pages ?? []).flatMap((page) => page.artifacts),
    [pages],
  );
  useSyncedPins(artifacts);

  const { fetchNextPage } = result;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  return {
    artifacts,
    total: pages === undefined ? null : (pages.at(-1)?.total ?? 0),
    loading: result.isLoading,
    error: result.error,
    hasMore: result.hasNextPage,
    loadingMore: result.isFetchingNextPage,
    loadMore,
  };
}

/** `GET /v1/artifacts/{id}` — the detail pane's own row. */
export function useArtifact(id: string | null): UseQueryResult<Artifact> {
  const result = useQuery({
    queryKey: qk.artifacts.detail(id ?? ""),
    queryFn: id !== null ? ({ signal }) => getArtifact(id, signal) : skipToken,
  });
  const row = result.data;
  useSyncedPins(useMemo(() => (row === undefined ? undefined : [row]), [row]));
  return result;
}

/** `GET /v1/artifacts/{id}/versions` — the History tab. */
export function useArtifactVersions(
  id: string | null,
): UseQueryResult<ArtifactVersion[]> {
  return useQuery({
    queryKey: qk.artifacts.versions(id ?? ""),
    queryFn:
      id !== null
        ? ({ signal }) => listArtifactVersions(id, signal)
        : skipToken,
  });
}

/**
 * `GET /v1/artifacts/{id}/diff` — the Diff tab.
 *
 * Disabled while there is no pair to compare: a v1-only artifact has nothing
 * to diff, and asking would be a 404 the tab would then have to explain away.
 */
export function useArtifactDiff(
  id: string | null,
  from: number,
  to: number,
): UseQueryResult<ArtifactDiff> {
  return useQuery({
    queryKey: qk.artifacts.diff(id ?? "", from, to),
    queryFn:
      id !== null && from >= 1 && to > from
        ? ({ signal }) => getArtifactDiff(id, from, to, signal)
        : skipToken,
  });
}

/**
 * An artifact's bytes as text, for the preview renderers.
 *
 * Guarded by the caller rather than here: images load by URL, binaries are not
 * text at all, and a very large file is not worth pulling into the webview —
 * `enabled` is where that policy lives (`views/library/preview.ts`).
 */
export function useArtifactText(
  id: string | null,
  enabled: boolean,
): UseQueryResult<string> {
  return useQuery({
    queryKey: qk.artifacts.content(id ?? ""),
    queryFn:
      id !== null && enabled
        ? ({ signal }) => getArtifactText(id, signal)
        : skipToken,
  });
}

/**
 * R37 from the app's side (d7-app-1): a read that finds a result file the
 * daemon marked missing clears the mark there, so the row and every list are
 * read again and the `missing` tag goes. `found` is the read's success; a
 * row that is not marked asks for nothing.
 */
export function useFoundAgain(artifact: Artifact | null, found: boolean): void {
  const client = useQueryClient();
  const id = artifact?.id ?? null;
  const marked = artifact?.missing === true;
  useEffect(() => {
    if (id === null || !marked || !found) return;
    void client.invalidateQueries({ queryKey: qk.artifacts.detail(id) });
    void client.invalidateQueries({ queryKey: qk.artifacts.lists() });
  }, [client, id, marked, found]);
}

export interface PinVariables {
  id: string;
  pinned: boolean;
}

/**
 * `PUT /v1/artifacts/{id}/pin`, optimistic in the local cache.
 *
 * A click made while the served store is not yet known carries a watch
 * (N-GUI-1): if the daemon is replaced before the answer, while the store is
 * still unknown, the answer writes no pin — the replacement dropped what was
 * set in that moment, and the old daemon's answer must not make it again or
 * reach the new store's pins. The lists are still asked again: they are the
 * current daemon's, and they set the pin.
 */
export function useTogglePin(): UseMutationResult<
  ArtifactPinState,
  Error,
  PinVariables,
  { previous: boolean; watch: ReplacementWatch | null }
> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, pinned }: PinVariables) => setArtifactPinned(id, pinned),
    onMutate: ({ id, pinned }) => {
      const previous = useUiStore.getState().isPinned(id);
      const watch = watchReplacement();
      useUiStore.getState().setPin(id, pinned);
      return { previous, watch };
    },
    onError: (_error, { id }, context) => {
      if (context !== undefined && context.watch?.replaced !== true)
        useUiStore.getState().setPin(id, context.previous);
    },
    onSuccess: (state, _variables, context) => {
      if (context?.watch?.replaced !== true)
        useUiStore.getState().setPin(state.id, state.pinned);
      void client.invalidateQueries({ queryKey: qk.artifacts.all() });
    },
    onSettled: (_data, _error, _variables, context) => {
      context?.watch?.stop();
    },
  });
}

/**
 * `artifactContentUrl(id)` — the URL an `<img>` loads, its token in the
 * query — drawn again whenever the connection is read again: at a `401`, at
 * a reconnect, and once the cache is an hour old by the wall clock
 * (`keepConnectionFresh`, TOKEN-REREAD). A view that called
 * `artifactContentUrl` in its render kept the token it was drawn with until
 * something else drew it again. `null` before the connection is read, and
 * for no artifact.
 */
export function useArtifactContentUrl(id: string | null): string | null {
  const info = useSyncExternalStore(subscribeConnection, getCachedConnection);
  return id === null || info === null ? null : artifactContentUrl(id);
}
