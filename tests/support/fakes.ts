import { pino } from "pino";
import type { Clock, PageFetcher } from "../../src/application/ports.js";

/** Pino logger that discards everything (keeps test output clean). */
export const silentLogger = pino({ level: "silent" });

/** Clock whose time only moves when the test says so. */
export class FakeClock implements Clock {
  private current: Date;

  constructor(start = "2026-12-06T12:00:00.000Z") {
    this.current = new Date(start);
  }

  now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

/** Fetcher returning canned HTML (or failing), counting calls. */
export class FakeFetcher implements PageFetcher {
  calls = 0;
  private error: Error | null = null;

  constructor(private html: string) {}

  fetch(): Promise<string> {
    this.calls += 1;
    return this.error ? Promise.reject(this.error) : Promise.resolve(this.html);
  }

  respondWith(html: string): void {
    this.html = html;
    this.error = null;
  }

  failWith(error: Error): void {
    this.error = error;
  }
}

/** Fetcher whose calls stay pending until the test resolves or rejects them. */
export class DeferredFetcher implements PageFetcher {
  calls = 0;
  private pending: { resolve: (html: string) => void; reject: (error: Error) => void }[] = [];

  fetch(): Promise<string> {
    this.calls += 1;
    return new Promise((resolve, reject) => {
      this.pending.push({ resolve, reject });
    });
  }

  resolveAll(html: string): void {
    this.pending.splice(0).forEach((p) => {
      p.resolve(html);
    });
  }

  rejectAll(error: Error): void {
    this.pending.splice(0).forEach((p) => {
      p.reject(error);
    });
  }
}
