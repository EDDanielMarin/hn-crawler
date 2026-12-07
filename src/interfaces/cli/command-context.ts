import type { Container } from "../../container.js";
import { renderJson } from "./formatters.js";

export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

/** Called with the server's stop function once `serve` is listening (e.g. to wire signals). */
export type ServerStartedHook = (stop: () => Promise<void>) => void;

/** What every command needs: the shared services, the output streams and error handling. */
export interface CommandContext {
  readonly container: Container;
  readonly io: CliIo;
  readonly onServerStarted: ServerStartedHook;
  /** Wraps an action so that its errors are reported and turned into an exit code. */
  guard<A extends unknown[]>(
    action: (...args: A) => void | Promise<void>,
  ): (...args: A) => Promise<void>;
  /** Writes `value` to stdout as JSON or with the given human-readable renderer. */
  print<T>(value: T, render: (value: T) => string, asJson?: boolean): void;
}

export interface CommandContextOptions {
  readonly container: Container;
  readonly io: CliIo;
  readonly onError: (error: unknown) => void;
  readonly onServerStarted: ServerStartedHook;
}

export function createCommandContext({
  container,
  io,
  onError,
  onServerStarted,
}: CommandContextOptions): CommandContext {
  return {
    container,
    io,
    onServerStarted,
    guard:
      (action) =>
      async (...args) => {
        try {
          await action(...args);
        } catch (error) {
          onError(error);
        }
      },
    print: (value, render, asJson = false) => {
      io.stdout(asJson ? renderJson(value) : render(value));
    },
  };
}
