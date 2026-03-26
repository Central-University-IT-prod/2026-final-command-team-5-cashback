import { createApiError } from "@/utils/apiError";
import { translateServerErrorKey } from "@/utils/translateServerError";

function getToken(): string | null {
  try {
    const raw = localStorage.getItem("t-auth-tokens");
    if (!raw) return null;
    return (JSON.parse(raw) as { accessToken?: string }).accessToken ?? null;
  } catch {
    return null;
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init.headers as Record<string, string>) ?? {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw createApiError("errors.offline");
    }
    throw createApiError("errors.network");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    const rawMessage = body.message ?? res.statusText;
    const key = translateServerErrorKey(rawMessage);
    throw createApiError(key, undefined, res.status);
  }
  return res.json() as Promise<T>;
}

export const http = {
  get: <T>(url: string, extraHeaders?: Record<string, string>) =>
    request<T>(url, { method: "GET", headers: extraHeaders }),
  post: <T>(url: string, body: unknown, extraHeaders?: Record<string, string>) =>
    request<T>(url, { method: "POST", body: JSON.stringify(body), headers: extraHeaders }),
};
