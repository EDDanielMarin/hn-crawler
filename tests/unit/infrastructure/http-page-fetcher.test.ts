import { describe, expect, it, vi } from "vitest";
import { SourceUnavailableError } from "../../../src/domain/errors.js";
import { HttpPageFetcher, type FetchFn } from "../../../src/infrastructure/hn/http-page-fetcher.js";

const URL_ = "https://news.ycombinator.com/";

/** Builds a fetcher whose HTTP client is an injected mock (no globals touched). */
const fetcherWith = (http: FetchFn, timeoutMs = 1000): HttpPageFetcher =>
  new HttpPageFetcher({ url: URL_, timeoutMs, fetch: http });

describe("HttpPageFetcher", () => {
  it("downloads the page with an identifying User-Agent and a timeout signal", async () => {
    const http = vi.fn<FetchFn>().mockResolvedValue(new Response("<html>ok</html>"));

    const html = await fetcherWith(http).fetch();

    expect(html).toBe("<html>ok</html>");
    expect(http).toHaveBeenCalledOnce();
    const [url, init] = http.mock.calls[0] ?? [];
    expect(url).toBe(URL_);
    expect(new Headers(init?.headers).get("user-agent")).toMatch(/^hn-crawler\//);
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it("maps non-2xx responses to SourceUnavailableError", async () => {
    const http = vi.fn<FetchFn>().mockResolvedValue(new Response("busy", { status: 503 }));

    await expect(fetcherWith(http).fetch()).rejects.toThrow(
      new SourceUnavailableError(`${URL_} responded with HTTP 503`),
    );
  });

  it("maps network errors and timeouts to SourceUnavailableError keeping the cause", async () => {
    const timeout = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    const http = vi.fn<FetchFn>().mockRejectedValue(timeout);

    const error: unknown = await fetcherWith(http, 1)
      .fetch()
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SourceUnavailableError);
    expect((error as SourceUnavailableError).message).toMatch(/timed out after 1 ms/);
    expect((error as SourceUnavailableError).cause).toBe(timeout);
  });

  it("does not retry on failure", async () => {
    const http = vi.fn<FetchFn>().mockRejectedValue(new TypeError("fetch failed"));

    await expect(fetcherWith(http).fetch()).rejects.toThrow(SourceUnavailableError);
    expect(http).toHaveBeenCalledOnce();
  });
});
