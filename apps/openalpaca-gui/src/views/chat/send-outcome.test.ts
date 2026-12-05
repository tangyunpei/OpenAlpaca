import { describe, expect, it } from "vitest";

import { ConnectionError } from "@/lib/connection";
import { ApiError } from "@/lib/http";

import { classifySendFailure, isAttachmentRefusal } from "./send-outcome";

describe("classifySendFailure (N-GUI-2's dispatch boundary)", () => {
  const refused = new ApiError("refused", 409, "SESSION_ARCHIVED");
  const transport = new ApiError("Failed to fetch", 0);

  it("reads anything after a 2xx as an accepted turn whose reply failed", () => {
    for (const error of [refused, transport, new SyntaxError("bad json")]) {
      expect(
        classifySendFailure({ fetched: true, accepted: true, error }),
      ).toBe("accepted_reply_failed");
    }
  });

  it("reads a failure before the request left the window as not sent, whatever it is", () => {
    for (const error of [
      new ConnectionError("no daemon"),
      new Error("daemon gone"),
      transport,
    ]) {
      expect(
        classifySendFailure({ fetched: false, accepted: false, error }),
      ).toBe("not_sent");
    }
  });

  it("reads only a daemon's non-2xx answer as a refusal", () => {
    expect(
      classifySendFailure({ fetched: true, accepted: false, error: refused }),
    ).toBe("refused");
    expect(
      classifySendFailure({
        fetched: true,
        accepted: false,
        error: new ApiError("boom", 500, "DB_ERROR"),
      }),
    ).toBe("refused");
  });

  it("reads everything else once the request was on its way as unknown", () => {
    for (const error of [
      transport,
      new DOMException("aborted", "AbortError"),
      new TypeError("Failed to fetch"),
      "a string",
      undefined,
    ]) {
      expect(
        classifySendFailure({ fetched: true, accepted: false, error }),
      ).toBe("unknown");
    }
  });

  it("tells an attachment refusal by its code", () => {
    expect(
      isAttachmentRefusal(new ApiError("x", 404, "ATTACHMENT_NOT_FOUND")),
    ).toBe(true);
    expect(isAttachmentRefusal(refused)).toBe(false);
    expect(isAttachmentRefusal(new Error("ATTACHMENT"))).toBe(false);
  });
});
