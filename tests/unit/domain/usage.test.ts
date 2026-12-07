import { describe, expect, it } from "vitest";
import { InvalidFilterError, SourceUnavailableError } from "../../../src/domain/errors.js";
import { buildUsageRecord, type UsageContext } from "../../../src/domain/usage.js";

const context: UsageContext = {
  requestedAt: new Date("2026-12-06T12:00:00.000Z"),
  finishedAt: new Date("2026-12-06T12:00:00.250Z"),
  filter: "short-titles",
  interface: "cli",
  forcedRefresh: true,
};

describe("buildUsageRecord", () => {
  it("describes a successful request", () => {
    expect(
      buildUsageRecord(context, { ok: true, entriesReturned: 12, dataSource: "fresh" }),
    ).toEqual({
      requestedAt: "2026-12-06T12:00:00.000Z",
      filter: "short-titles",
      interface: "cli",
      outcome: "success",
      errorCode: null,
      entriesReturned: 12,
      durationMs: 250,
      dataSource: "fresh",
      forcedRefresh: true,
    });
  });

  it("uses the domain error code for known failures", () => {
    const record = buildUsageRecord(
      { ...context, filter: "foo" },
      { ok: false, error: new InvalidFilterError("foo", ["none"]) },
    );

    expect(record).toMatchObject({
      filter: "foo",
      outcome: "error",
      errorCode: "INVALID_FILTER",
      entriesReturned: null,
      dataSource: null,
    });
  });

  it.each([
    [new SourceUnavailableError("down"), "SOURCE_UNAVAILABLE"],
    [new TypeError("boom"), "INTERNAL"],
    ["not even an error", "INTERNAL"],
  ])("maps %s to %s", (error, code) => {
    expect(buildUsageRecord(context, { ok: false, error }).errorCode).toBe(code);
  });
});
