import { z } from "zod";

const isoDateTime = z.string().datetime();

export const cashbackStatusSchema = z.enum(["draft", "active", "paused", "archived"]);
export const budgetStateSchema = z.enum(["available", "low", "exhausted"]);
export const entityTypeSchema = z.enum(["cashback", "cashback_budget", "client_selection", "spend_event"]);

export const cashbackBudgetSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  budgetLimit: z.number().nonnegative(),
  budgetReserved: z.number().nonnegative(),
  budgetSpent: z.number().nonnegative(),
  budgetAvailable: z.number().nonnegative(),
  hardCap: z.boolean(),
  budgetState: budgetStateSchema,
});

export const cashbackSchema = z.object({
  cashbackId: z.string().uuid(),
  name: z.string().max(80),
  engName: z.string().max(80).optional(),
  subtitle: z.string().max(140).optional(),
  iconUrl: z.string().url().optional(),
  status: cashbackStatusSchema,
  cashbackPercentMin: z.number().min(0).max(100),
  cashbackPercentMax: z.number().min(0).max(100),
  cashbackPercentDefault: z.number().min(0).max(100),
  cashbackPercentSource: z.enum(["manual", "predicted"]).optional(),
  cashbackPercentModelVersion: z.string().optional(),
  period: z.string().regex(/^\d{4}-\d{2}$/),
  budget: cashbackBudgetSchema.optional(),
  createdAt: isoDateTime.optional(),
  updatedAt: isoDateTime.optional(),
});

export const cashbackStatsSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}$/),
  impressions: z.number().int().nonnegative().default(0),
  selections: z.number().int().nonnegative().default(0),
  selectionRate: z.number().default(0),
  spendOperations: z.number().int().nonnegative().default(0),
  gmvFact: z.number().default(0),
  cashbackFact: z.number().default(0),
  costRateFact: z.number().default(0),
});

export const auditEventSchema = z.object({
  eventId: z.string().uuid(),
  entityType: entityTypeSchema,
  entityId: z.string(),
  action: z.string(),
  actorId: z.string(),
  beforeJson: z.record(z.any()).nullable().optional(),
  afterJson: z.record(z.any()).nullable().optional(),
  createdAt: isoDateTime,
});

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

const now = () => new Date().toISOString();

const validate = <T>(schema: z.ZodType<T>, data: unknown): T => schema.parse(data);

const buildBudget = (
  period: string,
  budgetLimit: number,
  budgetSpent: number,
  hardCap = true,
  budgetReserved = Math.round(budgetSpent * 0.12),
): CashbackBudget => {
  const budgetAvailable = Math.max(0, budgetLimit - budgetSpent - budgetReserved);
  const spendRatio = budgetLimit === 0 ? 0 : (budgetSpent + budgetReserved) / budgetLimit;
  const budgetState: BudgetState =
    spendRatio >= 1 ? "exhausted" : spendRatio >= 0.8 ? "low" : "available";

  return {
    period,
    budgetLimit,
    budgetReserved,
    budgetSpent,
    budgetAvailable,
    hardCap,
    budgetState,
  };
};

const mockCashbacksSeed: Cashback[] = [
  {
    cashbackId: "46e17c22-a8ab-4e63-8cc4-ec64cc7b7e51",
    name: "Рестораны",
    subtitle: "Кафе, фастфуд и доставка",
    iconUrl: "https://static.cashback.local/icons/restaurants.svg",
    status: "active",
    cashbackPercentMin: 5,
    cashbackPercentMax: 7,
    cashbackPercentDefault: 6,
    cashbackPercentSource: "predicted",
    cashbackPercentModelVersion: "cb-model-0.3.2",
    period: "2026-03",
    budget: buildBudget("2026-03", 2_400_000, 1_610_000),
    createdAt: "2026-02-12T08:00:00.000Z",
    updatedAt: "2026-03-10T12:15:00.000Z",
  },
  {
    cashbackId: "d4db23b6-f5a1-4a16-9ed0-9ab670d8dc5e",
    name: "Супермаркеты",
    subtitle: "Ежедневные покупки и большие чеки",
    iconUrl: "https://static.cashback.local/icons/grocery.svg",
    status: "active",
    cashbackPercentMin: 3,
    cashbackPercentMax: 5,
    cashbackPercentDefault: 4,
    cashbackPercentSource: "manual",
    period: "2026-03",
    budget: buildBudget("2026-03", 3_500_000, 2_940_000),
    createdAt: "2026-02-10T09:10:00.000Z",
    updatedAt: "2026-03-11T07:40:00.000Z",
  },
  {
    cashbackId: "7cc1a31e-9d6b-483a-9e4c-351ef72bb6aa",
    name: "Такси",
    subtitle: "Поездки по городу и в аэропорт",
    iconUrl: "https://static.cashback.local/icons/taxi.svg",
    status: "paused",
    cashbackPercentMin: 7,
    cashbackPercentMax: 10,
    cashbackPercentDefault: 8,
    cashbackPercentSource: "predicted",
    cashbackPercentModelVersion: "cb-model-0.3.2",
    period: "2026-03",
    budget: buildBudget("2026-03", 1_250_000, 970_000),
    createdAt: "2026-02-14T11:20:00.000Z",
    updatedAt: "2026-03-08T15:32:00.000Z",
  },
  {
    cashbackId: "95f9a8a5-c0f5-4f30-9c90-497c2a1f844f",
    name: "Аптеки",
    subtitle: "Здоровье и товары первой необходимости",
    iconUrl: "https://static.cashback.local/icons/pharmacy.svg",
    status: "active",
    cashbackPercentMin: 6,
    cashbackPercentMax: 6,
    cashbackPercentDefault: 6,
    cashbackPercentSource: "manual",
    period: "2026-03",
    budget: buildBudget("2026-03", 1_100_000, 690_000),
    createdAt: "2026-02-09T07:30:00.000Z",
    updatedAt: "2026-03-09T13:05:00.000Z",
  },
  {
    cashbackId: "8e7f2fd3-6c86-47ac-a35b-c7738fbc8266",
    name: "Маркетплейсы",
    subtitle: "Онлайн-покупки в крупных витринах",
    iconUrl: "https://static.cashback.local/icons/marketplace.svg",
    status: "draft",
    cashbackPercentMin: 2,
    cashbackPercentMax: 4,
    cashbackPercentDefault: 3,
    cashbackPercentSource: "predicted",
    cashbackPercentModelVersion: "cb-model-0.3.1",
    period: "2026-04",
    budget: buildBudget("2026-04", 2_800_000, 0),
    createdAt: "2026-03-12T10:45:00.000Z",
    updatedAt: "2026-03-12T10:45:00.000Z",
  },
  {
    cashbackId: "9c9f2a55-fd55-49eb-a9f9-f7d7c1356c2f",
    name: "Путешествия",
    subtitle: "Билеты, отели и страховки",
    iconUrl: "https://static.cashback.local/icons/travel.svg",
    status: "archived",
    cashbackPercentMin: 8,
    cashbackPercentMax: 12,
    cashbackPercentDefault: 10,
    cashbackPercentSource: "manual",
    period: "2026-02",
    budget: buildBudget("2026-02", 1_900_000, 1_860_000),
    createdAt: "2026-01-15T10:00:00.000Z",
    updatedAt: "2026-02-28T20:00:00.000Z",
  },
  {
    cashbackId: "f0d687d0-80ca-4477-b4bb-b2944a49158c",
    name: "Красота",
    subtitle: "Салоны, уход и косметика",
    iconUrl: "https://static.cashback.local/icons/beauty.svg",
    status: "active",
    cashbackPercentMin: 5,
    cashbackPercentMax: 9,
    cashbackPercentDefault: 7,
    cashbackPercentSource: "predicted",
    cashbackPercentModelVersion: "cb-model-0.3.0",
    period: "2026-03",
    budget: buildBudget("2026-03", 980_000, 410_000),
    createdAt: "2026-02-18T09:55:00.000Z",
    updatedAt: "2026-03-07T12:50:00.000Z",
  },
  {
    cashbackId: "13d81288-dd27-4b3c-bd42-633f0b950f9d",
    name: "Дом и ремонт",
    subtitle: "Товары для дома и ремонта",
    iconUrl: "https://static.cashback.local/icons/home.svg",
    status: "draft",
    cashbackPercentMin: 4,
    cashbackPercentMax: 6,
    cashbackPercentDefault: 5,
    cashbackPercentSource: "manual",
    period: "2026-04",
    budget: buildBudget("2026-04", 1_650_000, 0),
    createdAt: "2026-03-05T16:05:00.000Z",
    updatedAt: "2026-03-05T16:05:00.000Z",
  },
];

const mockStatsSeed: Record<string, CashbackStats> = {
  "46e17c22-a8ab-4e63-8cc4-ec64cc7b7e51": {
    period: "2026-03",
    impressions: 71_200,
    selections: 14_840,
    selectionRate: 20.8,
    spendOperations: 9_140,
    gmvFact: 26_880_000,
    cashbackFact: 1_610_000,
    costRateFact: 5.99,
  },
  "d4db23b6-f5a1-4a16-9ed0-9ab670d8dc5e": {
    period: "2026-03",
    impressions: 81_300,
    selections: 20_220,
    selectionRate: 24.9,
    spendOperations: 16_410,
    gmvFact: 73_500_000,
    cashbackFact: 2_940_000,
    costRateFact: 4,
  },
  "7cc1a31e-9d6b-483a-9e4c-351ef72bb6aa": {
    period: "2026-03",
    impressions: 46_100,
    selections: 9_600,
    selectionRate: 20.8,
    spendOperations: 5_900,
    gmvFact: 12_180_000,
    cashbackFact: 970_000,
    costRateFact: 7.96,
  },
  "95f9a8a5-c0f5-4f30-9c90-497c2a1f844f": {
    period: "2026-03",
    impressions: 55_000,
    selections: 11_500,
    selectionRate: 20.9,
    spendOperations: 7_240,
    gmvFact: 11_500_000,
    cashbackFact: 690_000,
    costRateFact: 6,
  },
  "8e7f2fd3-6c86-47ac-a35b-c7738fbc8266": {
    period: "2026-04",
    impressions: 0,
    selections: 0,
    selectionRate: 0,
    spendOperations: 0,
    gmvFact: 0,
    cashbackFact: 0,
    costRateFact: 0,
  },
  "9c9f2a55-fd55-49eb-a9f9-f7d7c1356c2f": {
    period: "2026-02",
    impressions: 22_800,
    selections: 3_890,
    selectionRate: 17.1,
    spendOperations: 1_940,
    gmvFact: 18_600_000,
    cashbackFact: 1_860_000,
    costRateFact: 10,
  },
  "f0d687d0-80ca-4477-b4bb-b2944a49158c": {
    period: "2026-03",
    impressions: 39_800,
    selections: 8_740,
    selectionRate: 22,
    spendOperations: 4_020,
    gmvFact: 5_850_000,
    cashbackFact: 410_000,
    costRateFact: 7.01,
  },
  "13d81288-dd27-4b3c-bd42-633f0b950f9d": {
    period: "2026-04",
    impressions: 0,
    selections: 0,
    selectionRate: 0,
    spendOperations: 0,
    gmvFact: 0,
    cashbackFact: 0,
    costRateFact: 0,
  },
};

const mockAuditSeed: AuditEvent[] = [
  {
    eventId: "873c6dc4-c3d9-4e4d-8cc7-5ddff506f41f",
    entityType: "cashback",
    entityId: "46e17c22-a8ab-4e63-8cc4-ec64cc7b7e51",
    action: "cashback.created",
    actorId: "admin",
    beforeJson: null,
    afterJson: { name: "Рестораны", status: "active" },
    createdAt: "2026-02-12T08:00:00.000Z",
  },
  {
    eventId: "1f1dcbe8-a680-4cae-b67c-238d854f2ca3",
    entityType: "cashback_budget",
    entityId: "46e17c22-a8ab-4e63-8cc4-ec64cc7b7e51",
    action: "cashback_budget.updated",
    actorId: "admin",
    beforeJson: { budgetLimit: 2_000_000 },
    afterJson: { budgetLimit: 2_400_000 },
    createdAt: "2026-03-03T11:00:00.000Z",
  },
  {
    eventId: "d15ad67c-5460-42b0-92ce-2ec661095f4e",
    entityType: "cashback",
    entityId: "7cc1a31e-9d6b-483a-9e4c-351ef72bb6aa",
    action: "cashback.status_changed",
    actorId: "admin",
    beforeJson: { status: "active" },
    afterJson: { status: "paused", reason: "Снизили давление на бюджет" },
    createdAt: "2026-03-08T15:32:00.000Z",
  },
  {
    eventId: "a2d9010a-71a2-4c0b-b3e2-e987a043d86e",
    entityType: "cashback",
    entityId: "8e7f2fd3-6c86-47ac-a35b-c7738fbc8266",
    action: "cashback.created",
    actorId: "admin",
    beforeJson: null,
    afterJson: { name: "Маркетплейсы", status: "draft" },
    createdAt: "2026-03-12T10:45:00.000Z",
  },
];

let cashbacksStore = [...mockCashbacksSeed];
const statsStore = { ...mockStatsSeed };
let auditStore = [...mockAuditSeed];

const delay = async (ms = 180) => new Promise((resolve) => setTimeout(resolve, ms));

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

const getCashbackIndex = (cashbackId: string) =>
  cashbacksStore.findIndex((item) => item.cashbackId === cashbackId);

const buildSelectionDistribution = (period: string) => {
  const cashbacks = cashbacksStore.filter((item) => item.period === period);
  const totals = cashbacks.reduce(
    (acc, cashback) => {
      const stats = statsStore[cashback.cashbackId];
      acc[0] += Math.round((stats?.selections ?? 0) * 0.18);
      acc[1] += Math.round((stats?.selections ?? 0) * 0.34);
      acc[2] += Math.round((stats?.selections ?? 0) * 0.29);
      acc[3] += Math.round((stats?.selections ?? 0) * 0.19);
      return acc;
    },
    [0, 0, 0, 0],
  );

  return totals.map((count, index) => ({
    categories: String(index + 1),
    count,
  }));
};

export async function listCashbacks(params: { period: string; status?: CashbackStatus }) {
  await delay();
  const items = cashbacksStore.filter((item) => {
    if (item.period !== params.period) {
      return false;
    }

    if (params.status && item.status !== params.status) {
      return false;
    }

    return true;
  });

  return validate(listCashbacksResponseSchema, { items: clone(items) });
}

export async function getCashback(cashbackId: string) {
  await delay();
  const cashback = cashbacksStore.find((item) => item.cashbackId === cashbackId);
  if (!cashback) {
    throw new Error("Cashback not found");
  }

  return validate(cashbackSchema, clone(cashback));
}

export async function createCashback(payload: CashbackCreateRequest) {
  await delay();
  const parsed = validate(cashbackCreateRequestSchema, payload);
  const createdAt = now();
  const cashback: Cashback = {
    cashbackId: crypto.randomUUID(),
    name: parsed.name,
    engName: parsed.engName,
    subtitle: parsed.subtitle,
    iconUrl: parsed.iconUrl,
    status: "draft",
    cashbackPercentMin: parsed.cashbackPercentMin,
    cashbackPercentMax: parsed.cashbackPercentMax,
    cashbackPercentDefault: parsed.cashbackPercentDefault,
    cashbackPercentSource: parsed.cashbackPercentSource,
    cashbackPercentModelVersion:
      parsed.cashbackPercentSource === "predicted" ? "cb-model-0.3.2" : undefined,
    period: parsed.period,
    budget: buildBudget(parsed.budget.period, parsed.budget.budgetLimit, 0, parsed.budget.hardCap),
    createdAt,
    updatedAt: createdAt,
  };

  cashbacksStore = [cashback, ...cashbacksStore];
  statsStore[cashback.cashbackId] = validate(cashbackStatsSchema, {
    period: cashback.period,
    impressions: 0,
    selections: 0,
    selectionRate: 0,
    spendOperations: 0,
    gmvFact: 0,
    cashbackFact: 0,
    costRateFact: 0,
  });
  auditStore = [
    {
      eventId: crypto.randomUUID(),
      entityType: "cashback",
      entityId: cashback.cashbackId,
      action: "cashback.created",
      actorId: "admin",
      beforeJson: null,
      afterJson: { name: cashback.name, status: cashback.status },
      createdAt,
    },
    ...auditStore,
  ];

  return validate(cashbackSchema, clone(cashback));
}

export async function updateCashback(cashbackId: string, payload: CashbackPatchRequest) {
  await delay();
  const parsed = validate(cashbackPatchRequestSchema, payload);
  const index = getCashbackIndex(cashbackId);
  if (index === -1) {
    throw new Error("Cashback not found");
  }

  const before = clone(cashbacksStore[index]);
  const next = {
    ...cashbacksStore[index],
    ...parsed,
    updatedAt: now(),
  };
  cashbacksStore[index] = validate(cashbackSchema, next);
  auditStore = [
    {
      eventId: crypto.randomUUID(),
      entityType: "cashback",
      entityId: cashbackId,
      action: "cashback.updated",
      actorId: "admin",
      beforeJson: before,
      afterJson: cashbacksStore[index],
      createdAt: now(),
    },
    ...auditStore,
  ];

  return validate(cashbackSchema, clone(cashbacksStore[index]));
}

export async function changeCashbackStatus(
  cashbackId: string,
  payload: CashbackStatusChangeRequest,
) {
  await delay();
  const parsed = validate(cashbackStatusChangeRequestSchema, payload);
  const index = getCashbackIndex(cashbackId);
  if (index === -1) {
    throw new Error("Cashback not found");
  }

  const previousStatus = cashbacksStore[index].status;
  cashbacksStore[index] = validate(cashbackSchema, {
    ...cashbacksStore[index],
    status: parsed.status,
    updatedAt: now(),
  });
  auditStore = [
    {
      eventId: crypto.randomUUID(),
      entityType: "cashback",
      entityId: cashbackId,
      action: "cashback.status_changed",
      actorId: "admin",
      beforeJson: { status: previousStatus },
      afterJson: { status: parsed.status, reason: parsed.reason },
      createdAt: now(),
    },
    ...auditStore,
  ];

  return validate(cashbackSchema, clone(cashbacksStore[index]));
}

export async function upsertCashbackBudget(
  cashbackId: string,
  payload: CashbackBudgetUpsertRequest,
) {
  await delay();
  const parsed = validate(cashbackBudgetUpsertRequestSchema, payload);
  const index = getCashbackIndex(cashbackId);
  if (index === -1) {
    throw new Error("Cashback not found");
  }

  const previousBudget = clone(cashbacksStore[index].budget);
  const spent = cashbacksStore[index].budget?.budgetSpent ?? 0;
  cashbacksStore[index] = validate(cashbackSchema, {
    ...cashbacksStore[index],
    period: parsed.period,
    budget: buildBudget(parsed.period, parsed.budgetLimit, spent, parsed.hardCap),
    updatedAt: now(),
  });
  statsStore[cashbackId] = validate(cashbackStatsSchema, {
    ...statsStore[cashbackId],
    period: parsed.period,
  });
  auditStore = [
    {
      eventId: crypto.randomUUID(),
      entityType: "cashback_budget",
      entityId: cashbackId,
      action: "cashback_budget.updated",
      actorId: "admin",
      beforeJson: previousBudget ?? null,
      afterJson: cashbacksStore[index].budget,
      createdAt: now(),
    },
    ...auditStore,
  ];

  return validate(cashbackBudgetSchema, clone(cashbacksStore[index].budget));
}

export async function getCashbackStats(cashbackId: string, period: string) {
  await delay();
  const cashback = cashbacksStore.find((item) => item.cashbackId === cashbackId);
  if (!cashback || cashback.period !== period) {
    throw new Error("Cashback stats not found");
  }

  const stats = statsStore[cashbackId];
  return validate(cashbackStatsSchema, clone(stats));
}

export async function searchAuditEvents(params: { period: string; entityType?: z.infer<typeof entityTypeSchema> }) {
  await delay();
  const periodPrefix = `${params.period}-`;
  const items = auditStore.filter((event) => {
    const matchesPeriod =
      event.createdAt.startsWith(periodPrefix) ||
      cashbacksStore.find((cashback) => cashback.cashbackId === event.entityId)?.period === params.period;
    if (!matchesPeriod) {
      return false;
    }

    if (params.entityType && event.entityType !== params.entityType) {
      return false;
    }

    return true;
  });

  return validate(auditEventsResponseSchema, { items: clone(items) });
}

export async function listAdminPeriods() {
  await delay();
  const periods = Array.from(new Set(cashbacksStore.map((item) => item.period)))
    .sort()
    .reverse()
    .map((period) => {
      const items = cashbacksStore.filter((item) => item.period === period);
      const totalBudget = items.reduce((sum, item) => sum + (item.budget?.budgetLimit ?? 0), 0);
      const totalSpent = items.reduce((sum, item) => sum + (item.budget?.budgetSpent ?? 0), 0);
      const status =
        period === "2026-04" ? "upcoming" : period === "2026-03" ? "active" : "closed";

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

  return clone(periods);
}

export async function getClientSelectionDistribution(period: string) {
  await delay();
  return clone(buildSelectionDistribution(period));
}
