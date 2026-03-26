import { describe, it, expect, vi } from "vitest";
import { createApiError, isApiError, getErrorMessage } from "./apiError";
import type { TFunction } from "i18next";

describe("createApiError", () => {
  it("returns an Error with i18nKey set", () => {
    const err = createApiError("errors.offline");
    expect(err).toBeInstanceOf(Error);
    expect(err.i18nKey).toBe("errors.offline");
  });

  it("sets i18nParams when provided", () => {
    const err = createApiError("serverErrors.unknown", { detail: "test" });
    expect(err.i18nParams).toEqual({ detail: "test" });
  });

  it("sets status when provided", () => {
    const err = createApiError("serverErrors.invalidEmailOrPassword", undefined, 401);
    expect(err.status).toBe(401);
  });

  it("does not set status when not provided", () => {
    const err = createApiError("errors.network");
    expect(err.status).toBeUndefined();
  });
});

describe("isApiError", () => {
  it("returns true for ApiError objects", () => {
    const err = createApiError("errors.offline");
    expect(isApiError(err)).toBe(true);
  });

  it("returns false for plain Error objects", () => {
    expect(isApiError(new Error("plain error"))).toBe(false);
  });

  it("returns false for null", () => {
    expect(isApiError(null)).toBe(false);
  });

  it("returns false for undefined", () => {
    expect(isApiError(undefined)).toBe(false);
  });

  it("returns false for strings", () => {
    expect(isApiError("some error")).toBe(false);
  });

  it("returns false for objects without i18nKey", () => {
    expect(isApiError({ message: "no key" })).toBe(false);
  });

  it("returns false when i18nKey is not a string", () => {
    expect(isApiError({ i18nKey: 42 })).toBe(false);
  });
});

describe("getErrorMessage", () => {
  const t = vi.fn((key: string, params?: Record<string, unknown>) =>
    params ? `${key}:${JSON.stringify(params)}` : key,
  ) as unknown as TFunction;

  it("translates ApiError using its i18nKey", () => {
    const err = createApiError("errors.offline");
    expect(getErrorMessage(err, t)).toBe("errors.offline");
  });

  it("passes i18nParams to translation function", () => {
    const err = createApiError("serverErrors.unknown", { detail: "oops" });
    const msg = getErrorMessage(err, t);
    expect(msg).toContain("serverErrors.unknown");
    expect(msg).toContain("oops");
  });

  it("falls back to fallbackKey for non-ApiError", () => {
    expect(getErrorMessage(new Error("plain"), t)).toBe("serverErrors.unknown");
  });

  it("uses custom fallbackKey", () => {
    expect(getErrorMessage("not an error", t, "custom.key")).toBe("custom.key");
  });
});
