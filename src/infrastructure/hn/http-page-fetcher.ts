import type { PageFetcher } from "../../application/ports.js";
import { SourceUnavailableError } from "../../domain/errors.js";

export const USER_AGENT = "hn-crawler/1.0 (+technical exercise; single request per crawl)";

export interface HttpPageFetcherOptions {
  readonly url: string;
  readonly timeoutMs: number;
}

/**
 * Downloads the front page with native fetch: one request, explicit timeout, identifying
 * User-Agent and no retries (be polite to the source).
 */
export class HttpPageFetcher implements PageFetcher {
  constructor(private readonly options: HttpPageFetcherOptions) {}

  async fetch(): Promise<string> {
    const { url, timeoutMs } = this.options;
    let response: Response;

    try {
      response = await fetch(url, {
        headers: { "user-agent": USER_AGENT, accept: "text/html" },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const reason =
        error instanceof DOMException && error.name === "TimeoutError"
          ? `timed out after ${timeoutMs} ms`
          : error instanceof Error
            ? error.message
            : String(error);
      throw new SourceUnavailableError(`Could not reach ${url}: ${reason}`, { cause: error });
    }

    if (!response.ok) {
      throw new SourceUnavailableError(`${url} responded with HTTP ${response.status}`);
    }
    return response.text();
  }
}
