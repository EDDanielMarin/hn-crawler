import type { Container } from "../../container.js";
import { renderJson } from "./formatters.js";

export interface CliIo {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

/** What every command needs: the shared services, the output streams and error handling. */
export interface CommandContext {
  readonly container: Container;
  readonly io: CliIo;
  /** Wraps an action so that its errors are reported and turned into an exit code. */
  guard<A extends unknown[]>(
    action: (...args: A) => void | Promise<void>,
  ): (...args: A) => Promise<void>;
  /** Writes `value` to stdout as JSON or with the given human-readable renderer. */
  print<T>(value: T, render: (value: T) => string, asJson?: boolean): void;
}

export function createCommandContext(
  container: Container,
  io: CliIo,
  onError: (error: unknown) => void,
): CommandContext {
  return {
    container,
    io,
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
