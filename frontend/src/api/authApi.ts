import { z } from "zod";

import { fetchJson } from "@/api/http";
import type { AuthTokens, User } from "@/api/types";

const backendUserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(["ADMIN", "USER"]),
  name: z.string().optional(),
  createdAt: z.string().optional(),
});

const backendAuthResponseSchema = z.object({
  accessToken: z.string(),
  expiresIn: z.number().int(),
  user: backendUserSchema,
});

type AuthRole = "admin" | "client";

const mapRole = (role: z.infer<typeof backendUserSchema>["role"]): AuthRole =>
  role === "ADMIN" ? "admin" : "client";

const normalizeAuthPayload = (payload: z.infer<typeof backendAuthResponseSchema>) => {
  const user: User = {
    userId: payload.user.id,
    email: payload.user.email,
    name: payload.user.name ?? payload.user.email.split("@")[0],
    createdAt: payload.user.createdAt ?? new Date().toISOString(),
  };
  const tokens: AuthTokens = {
    accessToken: payload.accessToken,
    expiresIn: payload.expiresIn,
    tokenType: "Bearer",
  };

  return {
    user,
    tokens,
    role: mapRole(payload.user.role),
  };
};

export async function authLogin(email: string, password: string): Promise<{
  user: User;
  tokens: AuthTokens;
  role: AuthRole;
}> {
  const payload = await fetchJson("/api/v1/auth/login", { method: "POST", body: { email, password } }, backendAuthResponseSchema);
  return normalizeAuthPayload(payload);
}

export async function authRegister(
  email: string,
  password: string,
  name?: string,
): Promise<{
  user: User;
  tokens: AuthTokens;
  role: AuthRole;
}> {
  const payload = await fetchJson(
    "/api/v1/auth/register",
    { method: "POST", body: { email, password, name } },
    backendAuthResponseSchema,
  );

  return normalizeAuthPayload(payload);
}
