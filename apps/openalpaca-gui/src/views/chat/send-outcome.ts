/**
 * What a chat send that did not plainly succeed is (N-GUI-2's dispatch
 * boundary), and the words the window says about it.
 *
 * Only proof moves a send out of "unknown":
 *   * `accepted` — the daemon answered `2xx` (`SendChatProgress.onAccepted`):
 *     the turn started, whatever failed after it.
 *   * `not_sent` — the failure came before the request left the window
 *     (`onFetch` never ran): no daemon saw it.
 *   * `refused` — the daemon answered non-2xx. Every such answer of
 *     `POST /v1/chat` comes before the turn is started (`send_chat_handler`:
 *     the plan's refusals and `send_message`'s preflight precede its
 *     `tokio::spawn`; the auth layer runs before the handler; no layer
 *     rewrites a response after it).
 * Anything else — a transport failure once the request was on its way, an
 * abort — may have reached the daemon, so it is "unknown": never put back in
 * the box, never retried (Astra, decisions j and o (8)).
 */

import { ApiError } from "@/lib/http";

export type SendFailure =
  "accepted_reply_failed" | "refused" | "not_sent" | "unknown";

export function classifySendFailure(seen: {
  fetched: boolean;
  accepted: boolean;
  error: unknown;
}): SendFailure {
  if (seen.accepted) return "accepted_reply_failed";
  if (!seen.fetched) return "not_sent";
  if (seen.error instanceof ApiError && seen.error.status >= 400)
    return "refused";
  return "unknown";
}

/** A refusal naming an attachment, which no file can be picked out of (o (8)). */
export function isAttachmentRefusal(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.code ?? "").startsWith("ATTACHMENT")
  );
}

// Astra's words (decisions f, j, n, o (9)), exactly as given.
export const ACCEPTED_REPLY_FAILED =
  "Accepted, but the reply connection failed";
export const SEND_STATUS_UNKNOWN = "Send status unknown.";
export const UNSENT_DRAFT = "You have an unsent draft.";
export const VIEW_DRAFT = "View draft";
export const DISCARD_DRAFT = "Discard this draft";
export const CONFIRM_DISCARD = "Confirm discard";
