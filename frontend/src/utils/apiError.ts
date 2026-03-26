import type { TFunction } from "i18next";

export type ApiError = Error & {
  i18nKey: string;
  i18nParams?: Record<string, unknown>;
  status?: number;
};

export function createApiError(
  i18nKey: string,
  i18nParams?: Record<string, unknown>,
  status?: number,
): ApiError {
  const error = new Error(i18nKey) as ApiError;
  error.i18nKey = i18nKey;
  if (i18nParams) error.i18nParams = i18nParams;
  if (typeof status === "number") error.status = status;
  return error;
}

export function isApiError(error: unknown): error is ApiError {
  return (
    typeof error === "object" &&
    error !== null &&
    "i18nKey" in error &&
    typeof (error as { i18nKey?: unknown }).i18nKey === "string"
  );
}

export function getErrorMessage(
  error: unknown,
  t: TFunction,
  fallbackKey = "serverErrors.unknown",
): string {
  if (isApiError(error)) {
    return t(error.i18nKey, error.i18nParams);
  }
  return t(fallbackKey);
}
