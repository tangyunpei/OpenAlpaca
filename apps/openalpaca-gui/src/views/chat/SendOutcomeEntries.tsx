/**
 * The chat sends that did not plainly succeed, where they were made (N-GUI-2).
 *
 * Each has its status line — the daemon's refusal in its own words, "Accepted,
 * but the reply connection failed", or "Send status unknown." — and keeps what
 * it could not put back, read-only:
 *   * a send whose status is unknown shows its text and its files' names
 *     under its line, to read and copy; it is never offered as unsent and
 *     never discarded (Astra, j; the lead's B-6);
 *   * a refused or never-sent message whose box had changed shows "You have
 *     an unsent draft." with "View draft": the text, read-only, and "Discard
 *     this draft", armed as "Confirm discard" before it acts.
 * Nothing here writes to the composer.
 */

import { useState } from "react";

import type { SendOp } from "./draft-store";
import {
  CONFIRM_DISCARD,
  DISCARD_DRAFT,
  UNSENT_DRAFT,
  VIEW_DRAFT,
} from "./send-outcome";

export function SendOutcomeEntries({
  ops,
  onDiscard,
}: {
  ops: readonly SendOp[];
  onDiscard: (id: number) => void;
}) {
  return (
    <>
      {ops.map((op) => (
        <SendOutcomeEntry key={op.id} op={op} onDiscard={onDiscard} />
      ))}
    </>
  );
}

function SendOutcomeEntry({
  op,
  onDiscard,
}: {
  op: SendOp;
  onDiscard: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [armed, setArmed] = useState(false);
  const unsent = op.failure !== "unknown" && op.text !== "";

  return (
    <div className="mb-[20px] font-mono text-2xs-plus">
      <p role="alert" className="text-red-ink">
        {op.line}
      </p>
      {op.failure === "unknown" && op.text !== "" && (
        <pre className="mt-[6px] break-words whitespace-pre-wrap text-faint select-text">
          {op.text}
        </pre>
      )}
      {op.files.length > 0 && (
        <ul className="mt-[6px] text-faint">
          {op.files.map((name, index) => (
            <li key={`${index}-${name}`}>{name}</li>
          ))}
        </ul>
      )}
      {unsent && (
        <div className="mt-[6px]">
          <p className="text-faint">
            {UNSENT_DRAFT}{" "}
            <button
              type="button"
              className="underline"
              aria-expanded={open}
              onClick={() => {
                setOpen((value) => !value);
                setArmed(false);
              }}
            >
              {VIEW_DRAFT}
            </button>
          </p>
          {open && (
            <div className="mt-[6px]">
              <pre className="break-words whitespace-pre-wrap select-text">
                {op.text}
              </pre>
              <button
                type="button"
                className="mt-[6px] text-red-ink underline"
                onClick={() => {
                  if (armed) onDiscard(op.id);
                  else setArmed(true);
                }}
              >
                {armed ? CONFIRM_DISCARD : DISCARD_DRAFT}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
