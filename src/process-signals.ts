/** Runs `stop` once when the process is asked to terminate (Ctrl+C or a service manager). */
export function stopOnSignals(stop: () => Promise<void>): void {
  const handle = (): void => {
    void stop();
  };
  process.once("SIGINT", handle);
  process.once("SIGTERM", handle);
}
