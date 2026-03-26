import { z } from "zod";

import { fetchJson } from "@/api/http";

const isoDateTime = z.string();

const backendStatusSchema = z.enum(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"]);
const backendBudgetStateSchema = z.enum(["AVAILABLE", "LOW", "EXHAUSTED"]);
const backendPercentSourceSchema = z.enum(["MANUAL", "PREDICTED"]);

export const cashbackStatusSchema = z.enum(["draft", "active", "paused", "archived"]);
export const budgetStateSchema = z.enum(["available", "low", "exhausted"]);
export const cashbackPercentSourceSchema = z.enum(["manual", "predicted"]);
export const entityTypeSchema = z.enum([
  "cashback",
  "cashback_budget",
  "client_selection",
  "spend_event",
]);

const money = z.preprocess((val) => (typeof val === "string" ? Number(val) : val), z.number());

const backendCashbackBudgetSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  budgetLimit: money,
  budgetReserved: money,
  budgetSpent: money,
  budgetAvailable: money,
  hardCap: z.boolean().nullable().optional(),
  budgetState: backendBudgetStateSchema,
});

const backendCashbackSchema = z.object({
  cashbackId: z.string().uuid(),
  name: z.string(),
  engName: z.string().nullable().optional(),
  subtitle: z.string().nullable().optional(),
  iconUrl: z.string().url().nullable().optional(),
  status: backendStatusSchema,
  cashbackPercentMin: money,
  cashbackPercentMax: money,
  cashbackPercentDefault: money,
  cashbackPercentSource: backendPercentSourceSchema.nullable().optional(),
  cashbackPercentModelVersion: z.string().nullable().optional(),
  period: z.string().regex(/^\d{4}-\d{2}$/),
  budget: backendCashbackBudgetSchema.nullable().optional(),
  createdAt: isoDateTime.optional(),
  updatedAt: isoDateTime.optional(),
});

const backendCashbackStatsSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  impressions: z.coerce.number().default(0),
  selections: z.coerce.number().default(0),
  selectionRate: z.coerce.number().default(0),
  spendOperations: z.coerce.number().default(0),
  gmvFact: z.coerce.number().default(0),
  cashbackFact: z.coerce.number().default(0),
  costRateFact: z.coerce.number().default(0),
});

const backendAuditEventSchema = z.object({
  eventId: z.string().uuid(),
  entityType: z.string(),
  entityId: z.string(),
  action: z.string(),
  actorId: z.string(),
  beforeJson: z.record(z.any()).nullable().optional(),
  afterJson: z.record(z.any()).nullable().optional(),
  createdAt: isoDateTime,
});

export const cashbackBudgetSchema = backendCashbackBudgetSchema.transform((budget) => ({
  period: budget.period,
  budgetLimit: budget.budgetLimit,
  budgetReserved: budget.budgetReserved,
  budgetSpent: budget.budgetSpent,
  budgetAvailable: budget.budgetAvailable,
  hardCap: budget.hardCap ?? true,
  budgetState: budgetStateSchema.parse(budget.budgetState.toLowerCase()),
}));

export const cashbackSchema = backendCashbackSchema.transform((cashback) => ({
  cashbackId: cashback.cashbackId,
  name: cashback.name,
  engName: cashback.engName ?? undefined,
  subtitle: cashback.subtitle ?? undefined,
  iconUrl: cashback.iconUrl ?? undefined,
  status: cashbackStatusSchema.parse(cashback.status.toLowerCase()),
  cashbackPercentMin: cashback.cashbackPercentMin,
  cashbackPercentMax: cashback.cashbackPercentMax,
  cashbackPercentDefault: cashback.cashbackPercentDefault,
  cashbackPercentSource: cashbackPercentSourceSchema.parse(
    (cashback.cashbackPercentSource ?? "manual").toLowerCase(),
  ),
  cashbackPercentModelVersion: cashback.cashbackPercentModelVersion ?? undefined,
  period: cashback.period,
  budget: cashback.budget ? cashbackBudgetSchema.parse(cashback.budget) : undefined,
  createdAt: cashback.createdAt,
  updatedAt: cashback.updatedAt,
}));

export const cashbackStatsSchema = backendCashbackStatsSchema;

export const auditEventSchema = backendAuditEventSchema.transform((event) => ({
  ...event,
  entityType: event.entityType.toLowerCase(),
}));

export const cashbackCreateRequestSchema = z.object({
  name: z.string().min(1).max(80),
  engName: z.string().max(80).optional(),
  subtitle: z.string().max(140).optional(),
  iconUrl: z.string().url().optional(),
  cashbackPercentMin: z.number().min(0).max(100),
  cashbackPercentMax: z.number().min(0).max(100),
  cashbackPercentDefault: z.number().min(0).max(100),
  cashbackPercentSource: z.enum(["manual", "predicted"]).default("manual"),
  cashbackPercentPredictionId: z.string().uuid().optional(),
  period: z.string().regex(/^\d{4}-\d{2}$/),
  budget: z.object({
    period: z.string().regex(/^\d{4}-\d{2}$/),
    budgetLimit: z.number().nonnegative(),
    hardCap: z.boolean().default(true),
  }),
  status: cashbackStatusSchema.optional(),
});

export const cashbackPatchRequestSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  engName: z.string().max(80).optional(),
  subtitle: z.string().max(140).optional(),
  iconUrl: z.string().url().optional(),
  cashbackPercentMin: z.number().min(0).max(100).optional(),
  cashbackPercentMax: z.number().min(0).max(100).optional(),
  cashbackPercentDefault: z.number().min(0).max(100).optional(),
  cashbackPercentSource: z.enum(["manual", "predicted"]).optional(),
  cashbackPercentPredictionId: z.string().uuid().optional(),
  status: cashbackStatusSchema.optional(),
});

export const cashbackStatusChangeRequestSchema = z.object({
  status: cashbackStatusSchema,
  reason: z.string().min(1).max(256),
});

export const cashbackBudgetUpsertRequestSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  budgetLimit: z.number().nonnegative(),
  hardCap: z.boolean().default(true),
});

export type Cashback = z.infer<typeof cashbackSchema>;
export type CashbackBudget = z.infer<typeof cashbackBudgetSchema>;
export type CashbackStats = z.infer<typeof cashbackStatsSchema>;
export type AuditEvent = z.infer<typeof auditEventSchema>;
export type CashbackStatus = z.infer<typeof cashbackStatusSchema>;
export type BudgetState = z.infer<typeof budgetStateSchema>;
export type CashbackCreateRequest = z.infer<typeof cashbackCreateRequestSchema>;
export type CashbackPatchRequest = z.infer<typeof cashbackPatchRequestSchema>;
export type CashbackStatusChangeRequest = z.infer<typeof cashbackStatusChangeRequestSchema>;
export type CashbackBudgetUpsertRequest = z.infer<typeof cashbackBudgetUpsertRequestSchema>;

const listCashbacksResponseSchema = z.object({
  items: z.array(cashbackSchema),
});

const auditEventsResponseSchema = z.object({
  items: z.array(auditEventSchema),
});

const toBackendStatus = (status?: CashbackStatus) => status?.toUpperCase();
const toBackendPercentSource = (source?: CashbackCreateRequest["cashbackPercentSource"]) =>
  source ? source.toUpperCase() : undefined;

const withSearchParams = (path: string, params?: Record<string, string | number | undefined>) => {
  const defined = Object.entries(params ?? {}).filter(([, value]) => value !== undefined && value !== "");
  if (defined.length === 0) {
    return path;
  }
  const search = new URLSearchParams();
  defined.forEach(([key, value]) => search.append(key, String(value)));
  return `${path}?${search.toString()}`;
};


export async function listCashbacks(params: { period?: string; status?: CashbackStatus }) {
  const url = withSearchParams("/api/v1/admin/cashbacks", {
    period: params.period,
    status: params.status ? params.status.toUpperCase() : undefined,
  });

  return fetchJson(url, { method: "GET" }, listCashbacksResponseSchema);
}

export async function getCashback(cashbackId: string) {
  return fetchJson(`/api/v1/admin/cashbacks/${cashbackId}`, { method: "GET" }, cashbackSchema);
}

export async function createCashback(payload: CashbackCreateRequest) {
  const body = {
    ...payload,
    cashbackPercentSource: toBackendPercentSource(payload.cashbackPercentSource),
    status: toBackendStatus(payload.status),
    budget: {
      ...payload.budget,
      hardCap: payload.budget.hardCap ?? true,
    },
  };

  return fetchJson("/api/v1/admin/cashbacks", { method: "POST", body }, cashbackSchema);
}

export async function updateCashback(cashbackId: string, payload: CashbackPatchRequest) {
  const body = {
    ...payload,
    cashbackPercentSource: toBackendPercentSource(payload.cashbackPercentSource),
    status: toBackendStatus(payload.status),
  };

  return fetchJson(`/api/v1/admin/cashbacks/${cashbackId}`, { method: "PUT", body }, cashbackSchema);
}

export async function changeCashbackStatus(
  cashbackId: string,
  payload: CashbackStatusChangeRequest,
) {
  const body = {
    ...payload,
    status: toBackendStatus(payload.status),
  };

  return fetchJson(
    `/api/v1/admin/cashbacks/${cashbackId}/status`,
    { method: "POST", body },
    cashbackSchema,
  );
}

export async function upsertCashbackBudget(
  cashbackId: string,
  payload: CashbackBudgetUpsertRequest,
) {
  const body = {
    ...payload,
    hardCap: payload.hardCap ?? true,
  };

  return fetchJson(
    `/api/v1/admin/cashbacks/${cashbackId}/budget`,
    { method: "PUT", body },
    cashbackBudgetSchema,
  );
}

export async function getCashbackStats(cashbackId: string, period: string) {
  const url = withSearchParams(`/api/v1/admin/cashbacks/${cashbackId}/stats`, { period });
  return fetchJson(url, { method: "GET" }, cashbackStatsSchema);
}

export async function searchAuditEvents(params: {
  period: string;
  entityType?: z.infer<typeof entityTypeSchema>;
}) {
  const url = withSearchParams("/api/v1/audit/events", params);
  return fetchJson(url, { method: "GET" }, auditEventsResponseSchema);
}

export async function listAdminPeriods() {
  const response = await listCashbacks({});
  const periods = Array.from(new Set(response.items.map((item) => item.period)))
    .sort()
    .reverse();

  const now = new Date();
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  return periods.map((period) => {
    const items = response.items.filter((item) => item.period === period);
    const totalBudget = items.reduce((sum, item) => sum + (item.budget?.budgetLimit ?? 0), 0);
    const totalSpent = items.reduce((sum, item) => sum + (item.budget?.budgetSpent ?? 0), 0);
    const status = period === currentPeriod ? "active" : period > currentPeriod ? "upcoming" : "closed";

    return {
      id: period,
      month: period,
      label: new Date(`${period}-01T00:00:00.000Z`).toLocaleString("ru-RU", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
      status,
      categoriesCount: items.length,
      totalBudget,
      totalSpent,
    };
  });
}

const categoryMeanScoreItemSchema = z.object({
  cashback_id: z.string().uuid().nullable().optional(),
  cat_name: z.string(),
  mean_score: z.coerce.number(),
});

export type CategoryMeanScoreItem = z.infer<typeof categoryMeanScoreItemSchema>;

export async function getCategoryMeanScores() {
  return fetchJson(
    "/api/v1/admin/cashbacks/category-mean-scores",
    { method: "GET" },
    z.array(categoryMeanScoreItemSchema),
  );
}

export async function getAllTimeBudgetByCategory() {
  const { items } = await listCashbacks({});
  const byName = new Map<string, { name: string; engName?: string; iconUrl?: string; totalSpent: number }>();

  for (const item of items) {
    const existing = byName.get(item.name);
    if (existing) {
      existing.totalSpent += item.budget?.budgetSpent ?? 0;
    } else {
      byName.set(item.name, {
        name: item.name,
        engName: item.engName,
        iconUrl: item.iconUrl ?? undefined,
        totalSpent: item.budget?.budgetSpent ?? 0,
      });
    }
  }

  return [...byName.values()].sort((a, b) => b.totalSpent - a.totalSpent);
}
