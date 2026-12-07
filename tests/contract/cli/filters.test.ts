import { afterEach, describe, expect, it } from "vitest";
import { listFilters } from "../../../src/domain/filters.js";
import { createTestContext, runCliCapture, type TestContext } from "../../support/harness.js";

describe("CLI: hn-crawler filters", () => {
  let ctx: TestContext;
  afterEach(() => {
    ctx.container.close();
  });

  it("lists every filter id with its description", async () => {
    ctx = createTestContext();

    const { code, stdout } = await runCliCapture(ctx.container, ["filters"]);

    expect(code).toBe(0);
    expect(stdout).toMatch(/^Id\s+Description/);
    for (const filter of listFilters()) {
      expect(stdout).toContain(filter.id);
      expect(stdout).toContain(filter.description);
    }
  });

  it("prints FilterInfo[] with --json", async () => {
    ctx = createTestContext();

    const { stdout } = await runCliCapture(ctx.container, ["filters", "--json"]);

    expect(JSON.parse(stdout)).toEqual(
      listFilters().map(({ id, description }) => ({ id, description })),
    );
  });
});
