import { describe, expect, it } from "vitest";
import { runCli } from "../../../src/interfaces/cli/program.js";
import { createTestContext } from "../../support/harness.js";

describe("CLI: hn-crawler serve", () => {
  it("starts the API and hands its stop function to the caller (no global signal handlers)", async () => {
    const { container } = createTestContext();
    const stops: (() => Promise<void>)[] = [];
    let stderr = "";
    const sigintListeners = process.listenerCount("SIGINT");

    const code = await runCli(["serve", "--port", "0"], {
      container,
      io: {
        stdout: () => undefined,
        stderr: (text) => {
          stderr += text;
        },
      },
      onServerStarted: (stop) => stops.push(stop),
    });
    const address = /listening on (\S+)/.exec(stderr)?.[1] ?? "";
    const health = await fetch(`${address}/health`);

    expect(code).toBe(0);
    expect(health.status).toBe(200);
    expect(stops).toHaveLength(1);
    expect(process.listenerCount("SIGINT")).toBe(sigintListeners);

    await stops[0]?.();
    expect(container.db.open).toBe(false);
  });
});
