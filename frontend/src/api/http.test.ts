import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { isApiError } from "@/utils/apiError";

// Mock dependencies before importing the module under test
vi.mock("@/hooks/use-toast", () => ({
  toast: vi.fn(),
}));

vi.mock("@/i18n", () => ({
  default: { t: (key: string) => key },
}));

import { fetchJson } from "./http";
import { toast } from "@/hooks/use-toast";
import { z } from "zod";

const mockFetch = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  vi.stubGlobal("navigator", { onLine: true });
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function makeResponse(body: unknown, status = 200): Response {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? "OK" : "Error",
    text: async () => text,
  } as unknown as Response;
}

describe("fetchJson — success", () => {
  it("returns parsed JSON on 200", async () => {
    mockFetch.mockResolvedValue(makeResponse({ id: 1, name: "test" }));
    const result = await fetchJson<{ id: number; name: string }>("/api/test");
    expect(result).toEqual({ id: 1, name: "test" });
  });

  it("returns null on empty body", async () => {
    mockFetch.mockResolvedValue(makeResponse(""));
    const result = await fetchJson("/api/empty");
    expect(result).toBeNull();
  });

  it("validates response with Zod schema when provided", async () => {
    const schema = z.object({ value: z.number() });
    mockFetch.mockResolvedValue(makeResponse({ value: 42 }));
    const result = await fetchJson("/api/test", undefined, schema);
    expect(result).toEqual({ value: 42 });
  });

  it("sends Authorization header when token is in localStorage", async () => {
    localStorage.setItem("t-auth-tokens", JSON.stringify({ accessToken: "tok-123" }));
    mockFetch.mockResolvedValue(makeResponse({}));
    await fetchJson("/api/secure");
    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok-123");
  });

  it("does not send Authorization header when no token", async () => {
    mockFetch.mockResolvedValue(makeResponse({}));
    await fetchJson("/api/public");
    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["Authorization"]).toBeUndefined();
  });
});

describe("fetchJson — HTTP errors", () => {
  it("throws ApiError with translated key on 401", async () => {
    mockFetch.mockResolvedValue(makeResponse({ message: "Invalid email or password" }, 401));
    await expect(fetchJson("/api/login")).rejects.toSatisfy((err: unknown) => {
      return isApiError(err) && err.i18nKey === "serverErrors.invalidEmailOrPassword";
    });
  });

  it("throws ApiError with status code attached", async () => {
    mockFetch.mockResolvedValue(makeResponse({ message: "Invalid token" }, 401));
    await expect(fetchJson("/api/secure")).rejects.toSatisfy((err: unknown) => {
      return isApiError(err) && (err as { status?: number }).status === 401;
    });
  });

  it("throws ApiError with serverErrors.unknown for unmapped server message", async () => {
    mockFetch.mockResolvedValue(makeResponse({ message: "Something exploded" }, 500));
    await expect(fetchJson("/api/fail")).rejects.toSatisfy((err: unknown) => {
      return isApiError(err) && err.i18nKey === "serverErrors.unknown";
    });
  });

  it("handles plain-text error body", async () => {
    mockFetch.mockResolvedValue(makeResponse("Bad Request", 400));
    await expect(fetchJson("/api/bad")).rejects.toSatisfy((err: unknown) => isApiError(err));
  });
});

describe("fetchJson — network errors", () => {
  it("throws errors.offline when navigator.onLine is false", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(fetchJson("/api/test")).rejects.toSatisfy((err: unknown) => {
      return isApiError(err) && err.i18nKey === "errors.offline";
    });
  });

  it("throws errors.network when navigator.onLine is true but fetch fails", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(fetchJson("/api/test")).rejects.toSatisfy((err: unknown) => {
      return isApiError(err) && err.i18nKey === "errors.network";
    });
  });
});

describe("fetchJson — Zod validation failure", () => {
  it("shows toast and rethrows when response does not match schema", async () => {
    const schema = z.object({ value: z.number() });
    mockFetch.mockResolvedValue(makeResponse({ value: "not-a-number" }));
    await expect(fetchJson("/api/bad-schema", undefined, schema)).rejects.toThrow();
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({ variant: "destructive" }),
    );
  });
});
