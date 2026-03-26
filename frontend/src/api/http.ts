import type { ZodSchema } from "zod";

import { toast } from "@/hooks/use-toast";
import i18n from "@/i18n";
import { createApiError } from "@/utils/apiError";
import { translateServerErrorKey } from "@/utils/translateServerError";

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: BodyInit | Record<string, unknown>;
};

function getAccessToken(): string | null {
  try {
    const raw = localStorage.getItem("t-auth-tokens");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { accessToken?: string };
    return parsed.accessToken ?? null;
  } catch {
    return null;
  }
}

const parseErrorMessage = async (response: Response): Promise<string> => {
  const text = await response.text();
  if (!text) return response.statusText || `HTTP ${response.status}`;
  try {
    const data = JSON.parse(text);
    if (typeof data === "object" && data !== null && "message" in data && typeof data.message === "string") {
      return data.message;
    }
  } catch {
    // ignore; fall back to raw text
  }
  return text;
};

const API_BASE = import.meta.env.DEV ? "" : import.meta.env.VITE_API_URL ?? "https://example.com";

const buildUrl = (input: RequestInfo): RequestInfo => {
  if (typeof input === "string") {
    const isAbsolute = /^https?:\/\//.test(input);
    return isAbsolute ? input : `${API_BASE}${input}`;
  }
  return input;
};

export async function fetchJson<T>(input: RequestInfo, options?: RequestOptions, schema?: ZodSchema<T>): Promise<T> {
  const token = getAccessToken();
  const init: RequestInit = {
    credentials: "include",
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body:
      options?.body && typeof options.body === "object" && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options?.body,
  };

  let response: Response;
  try {
    response = await fetch(buildUrl(input), init);
  } catch {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw createApiError("errors.offline");
    }
    throw createApiError("errors.network");
  }
  if (!response.ok) {
    const message = await parseErrorMessage(response);
    const key = translateServerErrorKey(message);
    throw createApiError(key, undefined, response.status);
  }

  const textBody = await response.text();
  let data: unknown = null;
  if (textBody) {
    try {
      data = JSON.parse(textBody);
    } catch {
      data = textBody;
    }
  }

  if (!schema) {
    return data as T;
  }

  try {
    return schema.parse(data);
  } catch (error) {
    toast({
      title: i18n.t("toast.invalidResponse"),
      description: error instanceof Error ? error.message : i18n.t("toast.responseValidationError"),
      variant: "destructive",
    });
    throw error;
  }
}
