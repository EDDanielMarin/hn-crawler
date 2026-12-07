import { afterEach, describe, expect, it, vi } from "vitest";
import { SourceUnavailableError } from "../../../src/domain/errors.js";
import { HttpPageFetcher } from "../../../src/infrastructure/hn/http-page-fetcher.js";

const URL_ = "https://news.ycombinator.com/";

describe("HttpPageFetcher", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("downloads the page with an identifying User-Agent and a timeout signal", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("<html>ok</html>", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const html = await new HttpPageFetcher({ url: URL_, timeoutMs: 1000 }).fetch();

    expect(html).toBe("<html>ok</html>");
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(URL_);
    expect(new Headers(init.headers).get("user-agent")).toMatch(/^hn-crawler\//);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("maps non-2xx responses to SourceUnavailableError", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("busy", { status: 503 })));

    await expect(new HttpPageFetcher({ url: URL_, timeoutMs: 1000 }).fetch()).rejects.toThrow(
      new SourceUnavailableError(`${URL_} responded with HTTP 503`),
    );
  });

  it("maps network errors and timeouts to SourceUnavailableError keeping the cause", async () => {
    const timeout = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timeout));

    const error: unknown = await new HttpPageFetcher({ url: URL_, timeoutMs: 1 })
      .fetch()
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SourceUnavailableError);
    expect((error as SourceUnavailableError).message).toMatch(/timed out after 1 ms/);
    expect((error as SourceUnavailableError).cause).toBe(timeout);
  });

  it("does not retry on failure", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", fetchMock);

    await expect(new HttpPageFetcher({ url: URL_, timeoutMs: 1000 }).fetch()).rejects.toThrow(
      SourceUnavailableError,
    );
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
